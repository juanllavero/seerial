import { type ChildProcess, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EXTERNAL_SUBTITLE_ID_BASE } from '@seerial/domain';
import { loadServerConfig } from '@/api/v1/servers/infrastructure/services/ServerSettings';
import {
  findExternalSubtitles,
  resolveExternalSubtitlePath,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/externalSubtitles';
import {
  executeFfmpeg,
  executeFfprobe,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import {
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import logger from '@/utils/logger';
import type {
  OpenedSession,
  OpenSessionParams,
  SessionSubtitle,
  VideoTranscodingServicePort,
} from '../../../application/ports/VideoTranscodingServicePort';
import {
  type ClientConstraints,
  type PlaybackPlan,
  planBitrate,
  planPlayback,
  type SourceMedia,
} from '../../../application/services/PlaybackPlan';
import {
  detectEncodingCapabilities,
  type EncodingCapabilities,
  getFfmpegExecutable,
  type TranscodeProfile,
  transcodeProfiles,
} from './HardwareAcceleration';
import {
  buildHlsArguments,
  buildPlaylist,
  fixedBoundaries,
  keyframeBoundaries,
  SEGMENT_LIST_FILE,
} from './hlsArguments';
import { probeKeyframes, probeSource } from './probeSource';

const log = logger.child({ category: 'Video Processing' });

/** Without requests for this long, a session stops encoding and frees its transcoding slot. */
const IDLE_STOP_MS = 90_000;
/** A player paused for longer than this has to open a new session. */
const IDLE_CLOSE_MS = 30 * 60_000;
const SWEEP_INTERVAL_MS = 15_000;
const SEGMENT_TIMEOUT_MS = 45_000;
const SEGMENT_POLL_MS = 150;
/** A request this far past the last encoded segment is a seek: encoding restarts there. */
const MAX_SEGMENTS_AHEAD = 3;
/** Segments kept behind the playback position, so a long film does not fill the disk. */
const SEGMENTS_KEPT_BEHIND = 30;
const STDERR_TAIL = 4000;
const SESSION_FOLDER = 'seerial-transcode';

interface Session {
  id: string;
  userId: string;
  input: string;
  dir: string;
  source: SourceMedia;
  plan: PlaybackPlan;
  /** What the client asked for when opening */
  constraints: ClientConstraints;
  /** Highest segment asked for since the last quality change */
  lastRequested: number;
  boundaries: number[];
  profiles: Array<TranscodeProfile | undefined>;
  /** Profile in use: moves forward when one fails with this file */
  profileIndex: number;
  capabilities: EncodingCapabilities;
  process: ChildProcess | null;
  /** Each run of ffmpeg writes in a folder of its own: a stopped one may still hold its files */
  runs: number;
  runDir: string;
  /** First segment of the running process */
  runStart: number;
  /** Encoded segments and their files */
  ready: Map<number, string>;
  stderr: string;
  failed: boolean;
  /** Number of the newest segment request */
  latestRequest: number;
  closed: boolean;
  lastAccess: number;
  subtitles: Map<number, { file: string; ready: boolean; failed: boolean }>;
}

interface TranscodeSettings {
  folder: string;
  preset: string;
  bufferSeconds: number;
  maxProcesses: number;
}

function readSettings(): TranscodeSettings {
  const { config } = loadServerConfig();
  const number = (value: unknown, fallback: number) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : fallback;
  };
  return {
    // Always a folder of its own: it is emptied, and the chosen one may hold other files
    folder: path.join(
      String(config.tempTranscodeFolder || '').trim() || os.tmpdir(),
      SESSION_FOLDER,
    ),
    preset: String(config.transcodePreset || 'veryfast'),
    bufferSeconds: number(config.transcodeBuffer, 60),
    maxProcesses: number(config.maxTranscodeProcesses, 4),
  };
}

/**
 * ASS subtitles name fonts that usually are attached to the video, which a converted stream does
 * not carry: they travel with the subtitle in a Matroska file, where the player finds both.
 */
const STYLED_SUBTITLE_OUTPUT = {
  extension: 'mks',
  args: ['-map', '0:t?', '-c', 'copy', '-f', 'matroska'],
};

const SUBTITLE_OUTPUTS: Record<string, { extension: string; args: string[] }> = {
  subrip: { extension: 'srt', args: ['-c:s', 'copy', '-f', 'srt'] },
  mov_text: { extension: 'srt', args: ['-c:s', 'srt', '-f', 'srt'] },
  webvtt: { extension: 'srt', args: ['-c:s', 'srt', '-f', 'srt'] },
  ass: STYLED_SUBTITLE_OUTPUT,
  ssa: STYLED_SUBTITLE_OUTPUT,
  hdmv_pgs_subtitle: { extension: 'sup', args: ['-c:s', 'copy', '-f', 'sup'] },
};
// Any other format (e.g. DVD bitmaps) stays as it is, in a Matroska file
const DEFAULT_SUBTITLE_OUTPUT = { extension: 'mks', args: ['-c:s', 'copy', '-f', 'matroska'] };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class HlsSessionManager implements VideoTranscodingServicePort {
  private readonly sessions = new Map<string, Session>();
  private sweeper: NodeJS.Timeout | null = null;
  private cleanedFolder: string | null = null;

  constructor() {
    // ffmpeg must not outlive the server
    process.once('exit', () => {
      for (const session of this.sessions.values()) session.process?.kill('SIGKILL');
    });
  }

  async openSession(params: OpenSessionParams): Promise<OpenedSession> {
    if (params.replaces) this.closeSession(params.replaces, params.userId);

    const source = await probeSource(params.filePath);
    const capabilities = await detectEncodingCapabilities();
    const { hevc } = capabilities;
    const constraints: ClientConstraints = {
      ...params.constraints,
      hevcEncoder: hevc && (hevc.tenBit ? '10bit' : '8bit'),
    };
    let plan = planPlayback(source, constraints, params.audioTrack);
    if (plan.mode === 'direct')
      return { mode: 'direct', bitrate: source.bitrate, sourceBitrate: source.bitrate };

    // Segments of a remux depend on the keyframes of the file: without them, transcode
    let boundaries: number[] = [];
    if (plan.mode === 'remux') {
      boundaries = await this.remuxBoundaries(params.filePath, source);
      if (!boundaries.length) {
        plan = planPlayback(
          source,
          { ...constraints, minimumMode: 'transcode' },
          params.audioTrack,
        );
      }
    }
    if (plan.mode === 'transcode') boundaries = fixedBoundaries(source.duration);

    if (plan.mode === 'transcode' && !params.allowTranscoding) {
      throw new ForbiddenException('Video transcoding is not allowed for this user');
    }

    const settings = readSettings();
    // Checked right before adding the session, with no await in between
    if (plan.mode === 'transcode' && this.activeTranscodes() >= settings.maxProcesses) {
      throw new HttpException(
        429,
        'The server reached its maximum number of simultaneous transcodes',
      );
    }

    const id = randomBytes(24).toString('hex');
    this.prepareFolder(settings.folder);
    const dir = path.join(settings.folder, id);
    fs.mkdirSync(dir, { recursive: true });

    this.sessions.set(id, {
      id,
      userId: params.userId,
      input: params.filePath,
      dir,
      source,
      plan,
      constraints,
      lastRequested: -1,
      boundaries,
      profiles:
        plan.mode === 'transcode'
          ? transcodeProfiles(capabilities, source.video, plan.video?.codec)
          : [undefined],
      profileIndex: 0,
      capabilities,
      process: null,
      runs: 0,
      runDir: dir,
      runStart: 0,
      ready: new Map(),
      stderr: '',
      failed: false,
      latestRequest: 0,
      closed: false,
      lastAccess: Date.now(),
      subtitles: new Map(),
    });
    this.startSweeper();
    log.info({ file: params.filePath, plan }, 'Playback session opened');

    return {
      mode: plan.mode,
      bitrate: planBitrate(source, plan),
      sourceBitrate: source.bitrate,
      sessionId: id,
    };
  }

  changeQuality(sessionId: string, userId: string, maxBitrate: number): number {
    const session = this.requireSession(sessionId);
    if (session.userId !== userId) throw new NotFoundException('Session not found');
    session.lastAccess = Date.now();
    const { plan, source } = session;
    if (plan.mode !== 'transcode' || !plan.video) return planBitrate(source, plan);

    const { video } = planPlayback(
      source,
      { ...session.constraints, maxBitrate, minimumMode: 'transcode' },
      plan.audio?.index,
    );
    // Only the picture changes: the player cannot follow another codec or audio mid stream
    if (!video || video.bitrate === plan.video.bitrate) return planBitrate(source, plan);
    session.plan = { ...plan, video };

    this.stopProcess(session);
    session.runDir = session.dir;
    // What the player already has stays; the rest is encoded again with the new quality
    for (const [segment, file] of session.ready) {
      session.ready.delete(segment);
      if (segment > session.lastRequested) this.removeFile(file);
    }
    log.info({ video }, 'Playback quality changed');
    return planBitrate(source, session.plan);
  }

  getPlaylist(sessionId: string): string {
    const session = this.requireSession(sessionId);
    return buildPlaylist(session.boundaries, session.source.duration);
  }

  async getSegment(sessionId: string, index: number): Promise<string> {
    const session = this.requireSession(sessionId);
    if (!Number.isInteger(index) || index < 0 || index >= session.boundaries.length) {
      throw new NotFoundException('Segment not found');
    }

    const deadline = Date.now() + SEGMENT_TIMEOUT_MS;
    // Only the newest request moves the encoder: after a seek, older ones still waiting would
    // otherwise restart it back and forth
    const request = ++session.latestRequest;
    session.lastRequested = index;

    while (Date.now() < deadline) {
      if (session.closed) break;
      session.lastAccess = Date.now();
      this.readSegmentList(session);
      const file = session.ready.get(index);
      if (file) {
        this.prune(session, index - SEGMENTS_KEPT_BEHIND);
        return file;
      }
      if (session.failed) break;

      const lastReady = this.lastReadyOfRun(session);
      const coming =
        session.process !== null &&
        index >= session.runStart &&
        index <= lastReady + MAX_SEGMENTS_AHEAD;
      if (!coming && request === session.latestRequest) this.startEncoding(session, index);
      await sleep(SEGMENT_POLL_MS);
    }

    throw new NotFoundException('The segment could not be generated');
  }

  async prepareSubtitle(
    sessionId: string,
    userId: string,
    streamIndex: number,
  ): Promise<SessionSubtitle> {
    const session = this.requireSession(sessionId);
    if (session.userId !== userId) throw new NotFoundException('Session not found');
    session.lastAccess = Date.now();

    let subtitle = session.subtitles.get(streamIndex);
    if (!subtitle && streamIndex >= EXTERNAL_SUBTITLE_ID_BASE) {
      const file = await this.styledSubtitleFile(session.input, streamIndex);
      subtitle =
        session.subtitles.get(streamIndex) ??
        this.extractSubtitle(session, streamIndex, STYLED_SUBTITLE_OUTPUT, file);
    }
    if (!subtitle) {
      const { streams } = await executeFfprobe(session.input, 45000);
      const stream = streams.find(
        (item) => item.index === streamIndex && item.codec_type === 'subtitle',
      );
      if (!stream) throw new NotFoundException('Subtitle track not found');
      // Another request may have started it while the file was read
      subtitle =
        session.subtitles.get(streamIndex) ??
        this.extractSubtitle(
          session,
          streamIndex,
          SUBTITLE_OUTPUTS[String(stream.codec_name)] ?? DEFAULT_SUBTITLE_OUTPUT,
        );
    }
    if (subtitle.failed) throw new HttpException(500, 'The subtitle track could not be extracted');
    return subtitle.ready ? { ready: true, file: subtitle.file } : { ready: false };
  }

  getSubtitlePath(sessionId: string, file: string): string {
    const session = this.requireSession(sessionId);
    const subtitle = [...session.subtitles.values()].find((item) => item.file === file);
    if (!subtitle?.ready) throw new NotFoundException('Subtitle not found');
    session.lastAccess = Date.now();
    return path.join(session.dir, subtitle.file);
  }

  closeSession(sessionId: string, userId: string): void {
    const session = this.sessions.get(sessionId);
    if (session && session.userId === userId) this.destroy(session);
  }

  closeAll(): void {
    for (const session of [...this.sessions.values()]) this.destroy(session);
  }

  private requireSession(sessionId: string): Session {
    const session = this.sessions.get(sessionId);
    if (!session) throw new NotFoundException('Session not found');
    return session;
  }

  private activeTranscodes(): number {
    const now = Date.now();
    return [...this.sessions.values()].filter(
      (session) => session.plan.mode === 'transcode' && now - session.lastAccess < IDLE_STOP_MS,
    ).length;
  }

  private async remuxBoundaries(file: string, source: SourceMedia): Promise<number[]> {
    try {
      const keyframes = await probeKeyframes(file, source);
      const boundaries = keyframeBoundaries(keyframes, source.duration);
      // A single segment for a long file means the keyframes could not be located
      return boundaries.length > 1 || source.duration < 30 ? boundaries : [];
    } catch (error) {
      log.warn({ error, file }, 'Could not read the keyframes of the video');
      return [];
    }
  }

  private startEncoding(session: Session, index: number): void {
    this.stopProcess(session);
    session.runDir = path.join(session.dir, `run-${++session.runs}`);
    fs.mkdirSync(session.runDir, { recursive: true });

    const settings = readSettings();
    const profile = session.profiles[session.profileIndex];
    const args = buildHlsArguments({
      input: session.input,
      outputDir: session.runDir,
      source: session.source,
      plan: session.plan,
      boundaries: session.boundaries,
      startSegment: index,
      profile,
      preset: settings.preset,
      bufferSeconds: settings.bufferSeconds,
      toneMapping: session.capabilities.toneMapping,
    });

    session.runStart = index;
    session.stderr = '';
    const child = spawn(getFfmpegExecutable(), args, { stdio: ['ignore', 'ignore', 'pipe'] });
    session.process = child;
    log.debug({ args }, 'Starting ffmpeg');

    child.stderr?.on('data', (data) => {
      session.stderr = (session.stderr + data.toString('utf8')).slice(-STDERR_TAIL);
    });

    const onExit = (code: number | null) => {
      // A process stopped on purpose is no longer the one of the session
      if (session.process !== child) return;
      this.readSegmentList(session);
      session.process = null;
      if (code === 0) return;

      log.warn({ code, profile, stderr: session.stderr }, 'ffmpeg failed');
      const produced = session.ready.has(index);
      // Failing from the start: try the next way of encoding (e.g. without the GPU)
      if (!produced && session.profileIndex < session.profiles.length - 1) session.profileIndex++;
      else if (!produced) session.failed = true;
    };
    child.on('error', (error) => {
      log.error({ error }, 'ffmpeg could not be started');
      onExit(-1);
    });
    child.on('close', onExit);
  }

  /** ffmpeg adds a segment to its list once the file is complete. */
  private readSegmentList(session: Session): void {
    let content: string;
    try {
      content = fs.readFileSync(path.join(session.runDir, SEGMENT_LIST_FILE), 'utf8');
    } catch {
      return;
    }
    // The last piece may be a line still being written
    for (const line of content.split('\n').slice(0, -1)) {
      const match = /^(\d+)\.ts,/.exec(line);
      if (!match) continue;
      const segment = Number(match[1]);
      const file = path.join(session.runDir, `${segment}.ts`);
      const previous = session.ready.get(segment);
      if (previous && previous !== file) this.removeFile(previous);
      session.ready.set(segment, file);
    }
  }

  private lastReadyOfRun(session: Session): number {
    let last = session.runStart - 1;
    while (session.ready.has(last + 1)) last++;
    return last;
  }

  private removeFile(file: string): void {
    // A file still being sent stays until the session is removed
    fs.rm(file, { force: true }, () => {});
  }

  private prune(session: Session, before: number): void {
    // Every few segments, not on each request
    if (before <= 0 || before % 10 !== 0) return;
    for (const [segment, file] of session.ready) {
      if (segment >= before) continue;
      session.ready.delete(segment);
      this.removeFile(file);
    }
  }

  /** The ASS file next to the video with that track id, to be sent with the fonts of the video. */
  private async styledSubtitleFile(video: string, trackId: number): Promise<string> {
    const track = (await findExternalSubtitles(video)).find((item) => item.id === trackId);
    const file =
      track?.externalFile && (track.codec === 'ASS' || track.codec === 'SSA')
        ? await resolveExternalSubtitlePath(video, track.externalFile)
        : null;
    if (!file) throw new NotFoundException('Subtitle track not found');

    // Matroska text is UTF-8: a file in another encoding is better read by the player as it is
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(await fs.promises.readFile(file));
    } catch {
      throw new HttpException(415, 'The subtitle file is not UTF-8');
    }
    return file;
  }

  /** Takes a stream of the video, or `externalFile`, out to a file of the session. */
  private extractSubtitle(
    session: Session,
    streamIndex: number,
    output: { extension: string; args: string[] },
    externalFile?: string,
  ) {
    const subtitle = {
      file: `sub-${streamIndex}.${output.extension}`,
      ready: false,
      failed: false,
    };
    session.subtitles.set(streamIndex, subtitle);

    const target = path.join(session.dir, subtitle.file);
    executeFfmpeg(
      [
        '-nostdin',
        '-v',
        'error',
        '-y',
        '-i',
        session.input,
        ...(externalFile ? ['-i', externalFile, '-map', '1:0'] : ['-map', `0:${streamIndex}`]),
        ...output.args,
        target,
      ],
      { lowPriority: true },
    )
      .then(() => {
        subtitle.ready = true;
      })
      .catch((error) => {
        subtitle.failed = true;
        log.warn({ error }, 'Could not extract the subtitle track');
      });
    return subtitle;
  }

  private stopProcess(session: Session): void {
    const child = session.process;
    if (!child) return;
    this.readSegmentList(session);
    session.process = null;
    child.kill('SIGKILL');
  }

  private destroy(session: Session): void {
    session.closed = true;
    const child = session.process;
    this.stopProcess(session);
    this.sessions.delete(session.id);

    // Windows does not delete files a process still holds
    const remove = () =>
      fs.rm(
        session.dir,
        { recursive: true, force: true, maxRetries: 5, retryDelay: 200 },
        () => {},
      );
    if (child && child.exitCode === null) child.once('close', remove);
    else remove();

    if (!this.sessions.size && this.sweeper) {
      clearInterval(this.sweeper);
      this.sweeper = null;
    }
  }

  private startSweeper(): void {
    if (this.sweeper) return;
    this.sweeper = setInterval(() => {
      const now = Date.now();
      for (const session of [...this.sessions.values()]) {
        const idle = now - session.lastAccess;
        if (idle > IDLE_CLOSE_MS) this.destroy(session);
        else if (idle > IDLE_STOP_MS) this.stopProcess(session);
      }
    }, SWEEP_INTERVAL_MS);
    this.sweeper.unref?.();
  }

  /** Removes what a previous run of the server left behind. */
  private prepareFolder(folder: string): void {
    fs.mkdirSync(folder, { recursive: true });
    if (this.cleanedFolder === folder) return;
    this.cleanedFolder = folder;
    for (const entry of fs.readdirSync(folder)) {
      if (!/^[0-9a-f]{48}$/.test(entry) || this.sessions.has(entry)) continue;
      fs.rm(path.join(folder, entry), { recursive: true, force: true }, () => {});
    }
  }
}
