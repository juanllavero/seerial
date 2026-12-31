import fs from 'node:fs';
import path from 'node:path';
import { fileSystemService } from '@/api/v1/shared/infrastructure/adapters/di/container';

/** Result of a migration that says which contents are still to be done */
export interface PendingReport {
  /** Contents that were not reachable, or failed */
  pending: string[];
}

type State = Record<string, string[] | undefined>;

const stateFile = () =>
  fileSystemService.getExternalPath('resources/config/startupMigrations.json');

const readState = (): State => {
  try {
    return JSON.parse(fs.readFileSync(stateFile(), 'utf-8')) as State;
  } catch {
    return {};
  }
};

/**
 * Migrations walk every content and its folder, which spins up every drive: they run completely
 * only once. Later starts retry what was left pending (e.g. a disconnected drive), if anything.
 */
export async function runStartupMigration(
  name: string,
  migrate: (only?: Set<string>) => Promise<PendingReport>,
): Promise<void> {
  const previous = readState()[name];
  if (previous && previous.length === 0) return;

  const { pending } = await migrate(previous ? new Set(previous) : undefined);

  const file = stateFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ ...readState(), [name]: pending }));
}

/** Lets the requests that are waiting be answered between two contents */
export const yieldToRequests = () => new Promise<void>((resolve) => setImmediate(resolve));
