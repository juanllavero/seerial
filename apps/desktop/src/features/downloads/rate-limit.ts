/** The server limits the requests per minute, and a long series needs many of them. */
const WAIT_MS = 15_000;
const ATTEMPTS = 6;

const isRateLimit = (error: unknown) =>
  (error as { response?: { status?: number } }).response?.status === 429 ||
  /\b429\b/.test(String(error));

export async function patiently<T>(request: () => Promise<T>, attempt = 1): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (!isRateLimit(error) || attempt >= ATTEMPTS) throw error;
    await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
    return patiently(request, attempt + 1);
  }
}
