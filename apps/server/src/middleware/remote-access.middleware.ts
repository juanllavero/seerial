import type { NextFunction, Request, Response } from 'express';
import logger from '@/utils/logger';
import { decideRemoteAccess } from '@/utils/remoteAccess';

const accessLogger = logger.child({ category: 'Remote Access' });

/** A blocked address is logged once a minute at most: a scan from outside would fill the log */
const LOG_INTERVAL_MS = 60_000;
const lastLogged = new Map<string, number>();

export function logBlockedConnection(ip: string, decision: string): void {
  const now = Date.now();
  if ((lastLogged.get(ip) ?? 0) > now - LOG_INTERVAL_MS) return;
  if (lastLogged.size > 1000) lastLogged.clear();
  lastLogged.set(ip, now);
  accessLogger.warn({ ip, decision }, 'Blocked a connection from outside the local network');
}

/**
 * First of all the middlewares: the API, the web client and the media are all behind it. The
 * address is Express's (`trust proxy` decides whether a proxy can tell the real one).
 */
export function remoteAccessMiddleware(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket?.remoteAddress || '';
  const decision = decideRemoteAccess(ip);
  if (decision === 'local' || decision === 'remote-allowed') {
    next();
    return;
  }

  logBlockedConnection(ip, decision);
  res.status(403).json({ error: 'Remote access denied' });
}
