/** Lower runs first */
export const TaskPriority = {
  play: 0,
  prefetch: 1,
  library: 2,
} as const;

interface QueuedTask {
  priority: number;
  order: number;
  key?: string;
  start: () => Promise<void>;
}

/**
 * Runs async tasks with a concurrency limit, the most urgent first. Used for yt-dlp, so playing a
 * song never waits behind a long list of library downloads: playback also has one slot of its own,
 * so it does not wait for the background tasks that are already running.
 */
export class PriorityTaskQueue {
  private readonly queue: QueuedTask[] = [];
  private active = 0;
  private counter = 0;

  constructor(private readonly concurrency: number) {}

  run<T>(priority: number, task: () => Promise<T>, key?: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({
        priority,
        order: this.counter++,
        key,
        start: () => task().then(resolve, reject),
      });
      this.sort();
      this.pump();
    });
  }

  /** Raises the priority of a waiting task, e.g. a prefetched song that is now being played */
  promote(key: string, priority: number): void {
    const task = this.queue.find((entry) => entry.key === key);
    if (!task || task.priority <= priority) return;
    task.priority = priority;
    this.sort();
    this.pump();
  }

  private sort(): void {
    this.queue.sort((a, b) => a.priority - b.priority || a.order - b.order);
  }

  get size(): number {
    return this.queue.length + this.active;
  }

  private pump(): void {
    while (this.queue.length > 0) {
      const slots = this.concurrency + (this.queue[0].priority === TaskPriority.play ? 1 : 0);
      if (this.active >= slots) return;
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
