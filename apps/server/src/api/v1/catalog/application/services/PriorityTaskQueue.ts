/** Lower runs first */
export const TaskPriority = {
  play: 0,
  prefetch: 1,
  library: 2,
} as const;

interface QueuedTask {
  priority: number;
  order: number;
  start: () => Promise<void>;
}

/**
 * Runs async tasks with a concurrency limit, the most urgent first. Used for yt-dlp, so playing a
 * song never waits behind a long list of library downloads.
 */
export class PriorityTaskQueue {
  private readonly queue: QueuedTask[] = [];
  private active = 0;
  private counter = 0;

  constructor(private readonly concurrency: number) {}

  run<T>(priority: number, task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        priority,
        order: this.counter++,
        start: () => task().then(resolve, reject),
      });
      this.queue.sort((a, b) => a.priority - b.priority || a.order - b.order);
      this.pump();
    });
  }

  get size(): number {
    return this.queue.length + this.active;
  }

  private pump(): void {
    while (this.active < this.concurrency && this.queue.length > 0) {
      const next = this.queue.shift();
      if (!next) return;
      this.active++;
      void next.start().finally(() => {
        this.active--;
        this.pump();
      });
    }
  }
}
