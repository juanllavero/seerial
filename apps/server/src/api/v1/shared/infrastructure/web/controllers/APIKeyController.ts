import { Body, Controller, Post, Route, Security, Tags } from '@tsoa/runtime';
import propertiesReader from 'properties-reader';
import { tmdbApiClient } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { messages } from '@/config/messages';
import { fileSystemService } from '../../adapters/di/container';
import { ApiResponse } from '../http/APIResponse';

interface APIKeyDTO {
  apiKey: string;
}

interface APIKeyResponse {
  status: 'VALID_API_KEY' | 'INVALID_API_KEY';
}

@Route('configuration')
@Tags('Configuration')
export class APIKeyController extends Controller {
  /**
   * Configure TMDB API key
   */
  @Post('api-key')
  @Security('adminAuth')
  public async configureApiKey(@Body() body: APIKeyDTO): Promise<ApiResponse<APIKeyResponse>> {
    const { apiKey } = body;

    const properties = propertiesReader({ sourceFile: fileSystemService.propertiesFilePath });

    // Save API key in properties file
    properties.set('TMDB_API_KEY', apiKey);
    await properties.save(fileSystemService.propertiesFilePath);

    if (!apiKey) {
      return ApiResponse.error(messages.errors.update, {
        status: 'INVALID_API_KEY',
      });
    }

    // A connection made with a previous token says nothing about this one
    tmdbApiClient.connectionStatus = false;
    const validApiKey = await tmdbApiClient.initialize();
    tmdbApiClient.THEMOVIEDB_API_TOKEN = apiKey;

    return ApiResponse.success(
      {
        status: validApiKey ? 'VALID_API_KEY' : 'INVALID_API_KEY',
      },
      messages.success.fetch,
    );
  }
}
