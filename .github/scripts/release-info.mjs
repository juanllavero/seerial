// Decides which apps must be released for the current commit, their versions and where they are built.
//
//   node .github/scripts/release-info.mjs            -> writes GitHub Actions outputs
//   node .github/scripts/release-info.mjs --print    -> prints them (local check)
//
// An app is released when something it is built from changed since its last release tag
// (server-v* / desktop-v* / mobile-v*), so a failed run is retried on the next push. Version:
// MAJOR.MINOR from the app's own manifest (bump it by hand when you want) + PATCH = commit count,
// which always grows and is reproducible. Release notes = commit subjects since the last tag.
//
// Platforms of each app (comma separated: windows,macos,linux): SERVER_PLATFORMS / DESKTOP_PLATFORMS,
// set from the repository variables of the same name. RELEASE_PLATFORMS (the manual run input)
// overrides both. Defaults: server windows, HTPC windows,macos.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const list = (value) =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
const force = list(process.env.FORCE);
const platformsOf = (variable, fallback) =>
  list(process.env.RELEASE_PLATFORMS || process.env[variable] || fallback);

// Changes that never produce a new build (docs, tests, editor files)
const IGNORED = [':(exclude,glob)**/*.md', ':(exclude,glob)**/__tests__/**', ':(exclude,glob)**/*.test.ts'];

const apps = {
  server: {
    tagPrefix: 'server-v',
    paths: ['apps/server', 'apps/web', 'libs', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml'],
    baseVersion: () => JSON.parse(fs.readFileSync('apps/server/package.json', 'utf8')).version,
    platforms: platformsOf('SERVER_PLATFORMS', 'windows'),
    // electron-builder: one runner per OS
    builds: {
      windows: { os: 'windows-latest', target: '--win' },
      macos: { os: 'macos-15', target: '--mac' },
      linux: { os: 'ubuntu-latest', target: '--linux' },
    },
  },
  mobile: {
    tagPrefix: 'mobile-v',
    paths: ['apps/mobile', 'libs', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml'],
    baseVersion: () => JSON.parse(fs.readFileSync('apps/mobile/app.json', 'utf8')).expo.version,
    // Unsigned iPhone app (.ipa) that AltStore, SideStore or Sideloadly sign on the device. Xcode 26
    // (iOS 26 SDK) is needed, hence its own runner image.
    platforms: ['ios'],
    builds: {
      ios: { os: 'macos-26' },
    },
  },
  desktop: {
    tagPrefix: 'desktop-v',
    paths: ['apps/desktop', 'libs', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml'],
    baseVersion: () => JSON.parse(fs.readFileSync('apps/desktop/src-tauri/tauri.conf.json', 'utf8')).version,
    platforms: platformsOf('DESKTOP_PLATFORMS', 'windows,macos'),
    // platform = key of the Tauri updater manifest (latest.json). No Linux build yet.
    builds: {
      windows: { os: 'windows-latest', platform: 'windows-x86_64' },
      macos: { os: 'macos-15', platform: 'darwin-aarch64' },
    },
  },
};

const commitCount = git('rev-list', '--count', 'HEAD');
const outputs = {};
const notesDir = process.env.RUNNER_TEMP ?? '.';

for (const [name, app] of Object.entries(apps)) {
  let lastTag = '';
  try {
    lastTag = git('describe', '--tags', '--abbrev=0', '--match', `${app.tagPrefix}*`, 'HEAD');
  } catch {
    // never released
  }

  const pathspec = [...app.paths, ...IGNORED];
  let changed = !lastTag || force.includes(name);
  if (!changed) {
    try {
      git('diff', '--quiet', lastTag, 'HEAD', '--', ...pathspec);
    } catch {
      changed = true;
    }
  }

  const include = app.platforms
    .filter((platform) => app.builds[platform])
    .map((platform) => ({ name: platform, ...app.builds[platform] }));

  const [major, minor] = app.baseVersion().split('.');
  const version = `${major}.${minor}.${commitCount}`;
  // The first release has nothing to compare with: listing the whole history says nothing useful
  const log = lastTag
    ? git('log', '--no-merges', '--pretty=format:%s', `${lastTag}..HEAD`, '--', ...pathspec)
    : 'First beta release';
  const subjects = log
    .split('\n')
    .map((subject) => subject.trim())
    .filter(Boolean);
  // The same subject repeated ("Fix", "Fixes"...) says nothing more the second time
  const notes = [...new Set(subjects)].map((subject) => `- ${subject}`).join('\n') || '- Maintenance build';
  const notesFile = path.join(notesDir, `${name}-notes.md`);
  fs.writeFileSync(notesFile, `${notes}\n`);

  Object.assign(outputs, {
    [`${name}_changed`]: String(changed && include.length > 0),
    [`${name}_version`]: version,
    [`${name}_last_tag`]: lastTag,
    [`${name}_notes_file`]: notesFile,
    [`${name}_matrix`]: JSON.stringify({ include }),
  });
}

if (process.argv.includes('--print') || !process.env.GITHUB_OUTPUT) {
  console.log(outputs);
} else {
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    `${Object.entries(outputs)
      .map(([k, v]) => `${k}=${v}`)
      .join('\n')}\n`,
  );
  console.log(outputs);
}
