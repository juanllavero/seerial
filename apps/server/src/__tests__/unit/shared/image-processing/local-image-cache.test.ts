import { EventEmitter } from 'node:events';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import sharp from 'sharp';
import { ImageProcessingServiceImpl } from '@/api/v1/shared/infrastructure/adapters/image-processing/ImageProcessingServiceImpl';

function createResponse(requestHeaders: Record<string, string> = {}) {
  const headers: Record<string, string> = {};
  const chunks: Buffer[] = [];
  const stream = new PassThrough();
  stream.on('data', (chunk: Buffer) => chunks.push(chunk));
  const res = Object.assign(stream, {
    req: Object.assign(new EventEmitter(), { headers: requestHeaders }),
    statusCode: 200,
    setHeader: (name: string, value: string) => {
      headers[name] = value;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
  });
  return { res, headers, body: () => Buffer.concat(chunks) };
}

describe('local image thumbnails', () => {
  let folder: string;
  let imagePath: string;
  let service: ImageProcessingServiceImpl;

  beforeAll(async () => {
    folder = await fs.mkdtemp(path.join(os.tmpdir(), 'seerial-thumbs-'));
    imagePath = path.join(folder, 'logo.png');
    await sharp({
      create: { width: 800, height: 400, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toFile(imagePath);
    service = new ImageProcessingServiceImpl({
      isFile: async () => true,
      createReadStream,
      getExternalPath: (relative: string) => path.join(folder, relative),
    } as never);
  });

  afterAll(async () => {
    await fs.rm(folder, { recursive: true, force: true });
  });

  it('resizes by width alone, keeping the proportions and the transparency', async () => {
    const response = createResponse();

    await service.streamLocalImage({ filePath: imagePath, res: response.res as never, width: 200 });

    const metadata = await sharp(response.body()).metadata();
    expect(response.headers['Content-Type']).toBe('image/webp');
    expect(metadata).toMatchObject({ width: 200, height: 100, hasAlpha: true });
  });

  it('answers 304 while the file has not changed', async () => {
    const first = createResponse();
    await service.streamLocalImage({ filePath: imagePath, res: first.res as never, width: 200 });

    const second = createResponse({ 'if-none-match': first.headers.ETag });
    await service.streamLocalImage({ filePath: imagePath, res: second.res as never, width: 200 });

    expect(second.res.statusCode).toBe(304);
    expect(second.body()).toHaveLength(0);
  });
});
