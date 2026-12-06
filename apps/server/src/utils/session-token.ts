import jwt from 'jsonwebtoken';
import { getJwtSecret } from '@/utils/jwt-secret';

/**
 * A session stays valid for a year and slides forward: every time it is used (at most once a day) the
 * server issues a fresh token, so someone who keeps using the app never has to log in again.
 */
export const SESSION_TOKEN_TTL_SECONDS = 365 * 24 * 60 * 60;

/** A token is renewed once it is older than this */
export const SESSION_TOKEN_RENEW_AFTER_SECONDS = 24 * 60 * 60;

interface SessionUser {
  id: string;
  username: string;
  type: string;
  tokenVersion?: number | null;
}

export function signSessionToken(user: SessionUser): string {
  return jwt.sign(
    {
      userId: user.id,
      username: user.username,
      type: user.type,
      tokenVersion: user.tokenVersion ?? 0,
    },
    getJwtSecret(),
    { expiresIn: SESSION_TOKEN_TTL_SECONDS },
  );
}

/**
 * `Set-Cookie` value of the session. Without `Max-Age` the browser would drop it when it closes,
 * which sends the user back to the login.
 */
export function sessionCookie(token: string): string {
  return [
    `token=${token}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${SESSION_TOKEN_TTL_SECONDS}`,
    process.env.NODE_ENV === 'production' ? 'Secure' : null,
  ]
    .filter(Boolean)
    .join('; ');
}
