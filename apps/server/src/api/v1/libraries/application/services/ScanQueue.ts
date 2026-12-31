import type { QueuedScan } from '@seerial/domain';
import logger from '@/utils/logger';
import { scanActivity } from '@/api/v1/shared/infrastructure/services/ScanActivityTracker';

interface ScanJob {
  /** What makes a job unique: the library, or the library and the kind of job */
  key: string;
  library: QueuedScan;
  run: () => Promise<void>;
}

/**
 * Runs library scans one after another, never in parallel: a scan (manual, automatic or of a new
 * library) waits for the one in progress. There is no limit to how many can wait. A job that is
 * already waiting or running is not queued twice.
 */
export class ScanQueue {
  private readonly pending: ScanJob[] = [];
  private running: ScanJob | null = null;

  /** Whether the job is running or waiting for its turn. */
  isScheduled(key: string): boolean {
    return this.running?.key === key || this.pending.some((j) => j.key === key);
  }

  /**
   * Queues a scan. Returns false when that job is already scheduled.
   * The queue is started right away if nothing is running.
   */
  enqueue(key: string, library: QueuedScan, run: () => Promise<void>): boolean {
    if (this.isScheduled(key)) {
      logger.warn({ key }, 'Library scan already scheduled, ignoring request');
      return false;
    }

    this.pending.push({ key, library, run });
    void this.pump();
    this.reportWaiting();
    return true;
  }

  /** Resolves when nothing is running or waiting anymore. */
  async idle(): Promise<void> {
    while (this.running || this.pending.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  private async pump(): Promise<void> {
    if (this.running) return;

    const job = this.pending.shift();
    if (!job) return;

    this.running = job;

    try {
      // Started before reporting the queue, so clients never see an idle server between two scans
      const done = job.run();
      this.reportWaiting();
      await done;
    } catch (error) {
      logger.error({ key: job.key, error }, 'Scan job failed');
    } finally {
      this.running = null;
      void this.pump();
    }
  }

  private reportWaiting(): void {
    // Each library once, even when it waits for two kinds of job
    const waiting = new Map(this.pending.map((job) => [job.library.libraryId, job.library]));
    scanActivity.setQueued([...waiting.values()]);
  }
}

export const scanQueue = new ScanQueue();
