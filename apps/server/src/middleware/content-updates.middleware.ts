import type { NextFunction, Request, Response } from 'express';
import type { NotificationServicePort } from '@/api/v1/shared/application/ports/NotificationServicePort';

type ContentEdit = 'data' | 'images';

/** Edits that come together (a dialog that saves several things) are one notification. */
const DEBOUNCE_MS = 300;

const ID = '[^/]+';

/**
 * Requests that change what the clients show. Listed one by one: playback progress, watch states
 * and stream sessions are writes too, and happen all the time.
 */
const RULES: { methods: string[]; path: RegExp; edit: ContentEdit }[] = [
  { methods: ['POST'], path: new RegExp(`^artwork/${ID}/${ID}/${ID}$`), edit: 'images' },
  { methods: ['POST'], path: /^(images|downloads\/image)$/, edit: 'images' },
  {
    methods: ['PATCH', 'DELETE'],
    path: new RegExp(
      `^(albums|collections|episodes|libraries|movies|playlists|seasons|series|songs|videos|music/playlists)/${ID}$`,
    ),
    edit: 'data',
  },
  { methods: ['PATCH'], path: new RegExp(`^(artists|series/show)/${ID}$`), edit: 'data' },
  { methods: ['POST'], path: /^(collections|libraries|playlists|music\/playlists)$/, edit: 'data' },
  {
    methods: ['POST', 'DELETE'],
    path: new RegExp(`^collections/${ID}/(movies|series|albums)/${ID}$`),
    edit: 'data',
  },
  { methods: ['POST'], path: new RegExp(`^collections/${ID}/items/order$`), edit: 'data' },
  { methods: ['PATCH'], path: new RegExp(`^libraries/${ID}/order$`), edit: 'data' },
  { methods: ['PATCH'], path: new RegExp(`^songs/${ID}/live-versions/order$`), edit: 'data' },
  { methods: ['PUT'], path: /^playlists\/order$/, edit: 'data' },
  { methods: ['PATCH'], path: new RegExp(`^(music/)?playlists/${ID}/order$`), edit: 'data' },
  { methods: ['POST'], path: new RegExp(`^(music/)?playlists/${ID}/songs$`), edit: 'data' },
  { methods: ['DELETE'], path: new RegExp(`^(music/)?playlists/${ID}/songs/${ID}$`), edit: 'data' },
];

const IMAGE_FIELDS = [
  'coverSrc',
  'posterSrc',
  'musicPosterSrc',
  'logoSrc',
  'backgroundSrc',
  'imgSrc',
];

/** An edit with an image: the file is replaced keeping its name, so its address says nothing. */
const hasImage = (body: unknown): boolean =>
  !!body &&
  typeof body === 'object' &&
  IMAGE_FIELDS.some((field) => !!(body as Record<string, unknown>)[field]);

/** What a request edits, or `null` if clients do not have to hear about it. */
export function classifyContentEdit(method: string, path: string): ContentEdit | null {
  const route = /^\/api\/(.+?)\/*$/i.exec(path)?.[1];
  if (!route) return null;

  return RULES.find((rule) => rule.methods.includes(method) && rule.path.test(route))?.edit ?? null;
}

/**
 * Tells the connected clients when somebody has edited content, once the edit has succeeded. The
 * message says nothing about the content: every client asks again for what it is allowed to see.
 */
export function createContentUpdatesMiddleware(
  notifications: Pick<NotificationServicePort, 'broadcast'>,
) {
  let timer: NodeJS.Timeout | null = null;
  let images = false;

  return (req: Request, res: Response, next: NextFunction): void => {
    const edit = classifyContentEdit(req.method, req.path);

    if (edit) {
      const editsImages = edit === 'images' || hasImage(req.body);
      res.once('finish', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) return;

        images ||= editsImages;
        if (timer) return;
        timer = setTimeout(() => {
          const body = { images };
          timer = null;
          images = false;
          notifications.broadcast(JSON.stringify({ header: 'CONTENT_UPDATED', body }));
        }, DEBOUNCE_MS);
        timer.unref();
      });
    }

    next();
  };
}
