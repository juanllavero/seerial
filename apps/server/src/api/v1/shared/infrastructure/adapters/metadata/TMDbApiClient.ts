import propertiesReader from 'properties-reader';
import logger from '@/utils/logger';
import { fileSystemService } from '../di/container';

const movieDbLogger = logger.child({ category: 'MovieDB' });

const API_KEY_STATUS_TTL_MS = 10 * 60 * 1000;

type TMDbApiResponse = {
  results: unknown[];
  cast: unknown[];
  crew: unknown[];
  backdrops: unknown[];
  posters: unknown[];
  stills: unknown[];
  [key: string]: unknown;
};

export class TMDbApiClient {
  private BASE_URL = 'https://api.themoviedb.org/3';
  public THEMOVIEDB_API_TOKEN: string = '';
  public connectionStatus: boolean = false;

  async makeRequest<T = TMDbApiResponse>(
    endpoint: string,
    queryParams: Record<string, string | number | boolean | null | undefined> = {},
  ): Promise<T> {
    const url = new URL(`${this.BASE_URL}/${endpoint}`);

    Object.entries(queryParams).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        url.searchParams.append(key, String(value));
      }
    });

    const response = await fetch(url.toString(), {
      headers: {
        accept: 'application/json',
        Authorization: `Bearer ${this.THEMOVIEDB_API_TOKEN}`,
      },
    });

    return (await response.json()) as T;
  }

  private apiKeyStatusCache: { token: string; valid: boolean; at: number } | null = null;

  /**
   * Whether the TMDB key is valid. The check is a request to TMDB (100-600 ms) and the clients ask
   * for it on every page load, so a valid result is remembered for a few minutes.
   */
  getAPIKeyStatus = async (): Promise<boolean> => {
    const cached = this.apiKeyStatusCache;
    if (
      cached?.valid &&
      cached.token === this.THEMOVIEDB_API_TOKEN &&
      Date.now() - cached.at < API_KEY_STATUS_TTL_MS
    ) {
      return true;
    }

    const valid = await this.fetchAPIKeyStatus();
    this.apiKeyStatusCache = { token: this.THEMOVIEDB_API_TOKEN, valid, at: Date.now() };
    return valid;
  };

  private fetchAPIKeyStatus = async (): Promise<boolean> => {
    const url = `${this.BASE_URL}/authentication`;
    const options = {
      method: 'GET',
      headers: {
        accept: 'application/json',
        Authorization: `Bearer ${this.THEMOVIEDB_API_TOKEN}`,
      },
    };

    try {
      // A TMDB that does not answer must not leave the check hanging
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) });
      const data = (await response.json()) as { success: boolean };
      return data.success === true;
    } catch {
      // No connection to TMDB: the key cannot be confirmed
      return false;
    }
  };

  async initialize(): Promise<boolean> {
    if (this.connectionStatus) return true;

    const propertiesFilePath = fileSystemService.getExternalPath(
      fileSystemService.join('resources', 'config', 'keys.properties'),
    );

    if (!(await fileSystemService.isFile(propertiesFilePath))) {
      movieDbLogger.warn('keys.properties file not found, omitting connection with TMDB.');
      return false;
    }

    const properties = propertiesReader({ sourceFile: propertiesFilePath });

    // Get API Key
    this.THEMOVIEDB_API_TOKEN = properties.get('TMDB_API_KEY') as string;

    if (this.THEMOVIEDB_API_TOKEN) {
      const apiKeyStatus = await this.getAPIKeyStatus();

      if (!apiKeyStatus) {
        movieDbLogger.error('Invalid API Key');
        return false;
      }

      movieDbLogger.info('Connected to TheMovieDB');
      this.connectionStatus = true;

      return true;
    } else {
      movieDbLogger.error('This App needs an API Key from TheMovieDB');
      return false;
    }
  }
}
