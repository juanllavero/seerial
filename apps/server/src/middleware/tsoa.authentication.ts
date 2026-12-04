import type { IncomingMessage } from 'node:http';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { HTTPCodes } from '@/api/v1/shared/domain/types/HTTPCodes';
import {
  ForbiddenException,
  HttpException,
  NotFoundException,
  UnauthorizedException,
} from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import type { UserDTO } from '@/api/v1/users/application/dtos/UserDTOs';
import { UserModel } from '@/api/v1/users/infrastructure/persistence/models/UserModel';
import { messages } from '@/config/messages';
import { UserType } from '@/utils/constants';
import { getJwtSecret } from '@/utils/jwt-secret';
import { isLocalNetworkAddress } from '@/utils/remoteAccess';
import logger from '../utils/logger';

/**
 * Function required by tsoa to handle authentication
 * @param request Express request
 * @param securityName Name of the security scheme (bearerAuth, cookieAuth, cookieAuthFast, adminAuth, managementAuth, userManagementAuth, public)
 */
export async function expressAuthentication(
  request: Request,
  securityName: string,
): Promise<UserDTO | null> {
  switch (securityName) {
    case 'public':
      return null;
    case 'bearerAuth':
    case 'cookieAuth':
      return await authenticateFull(request);
    case 'cookieAuthFast':
      return await authenticateFast(request);
    case 'adminAuth':
      return await authenticateAdmin(request);
    case 'managementAuth':
      return await authenticateManagement(request);
    case 'userManagementAuth':
      return await authenticateUserManagement(request);
    default:
      throw new Error('Unsupported authentication method');
  }
}

function getTokenFromRequest(request: Request): string | null {
  const cookieToken = request.cookies?.token as string | undefined;
  if (cookieToken) {
    return cookieToken;
  }

  const authorization = request.headers.authorization;
  if (!authorization) {
    return null;
  }

  const [scheme, token] = authorization.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return null;
  }

  return token;
}

const TOKEN_REFRESH_THRESHOLD_DAYS = 10;
const SECONDS_PER_DAY = 86400;

/**
 * If the decoded token expires in fewer than TOKEN_REFRESH_THRESHOLD_DAYS days,
 * signs a fresh 30-day token and attaches it to the request so the
 * tokenRefreshMiddleware can forward it to the client.
 */
function maybeAttachRefreshedToken(
  request: Request,
  decoded: {
    userId: string;
    username?: string;
    type?: string;
    tokenVersion?: number;
    exp?: number;
  },
  user: UserModel,
): void {
  if (!decoded.exp) return;
  const secondsRemaining = decoded.exp - Math.floor(Date.now() / 1000);
  if (secondsRemaining > TOKEN_REFRESH_THRESHOLD_DAYS * SECONDS_PER_DAY) return;

  const newToken = jwt.sign(
    {
      userId: user.id,
      username: user.username,
      type: user.type,
      tokenVersion: user.tokenVersion,
    },
    getJwtSecret(),
    { expiresIn: '30d' },
  );
  request.refreshedToken = newToken;
}

async function authenticateFull(request: Request): Promise<UserDTO> {
  const token = getTokenFromRequest(request);

  if (!token) {
    throw new UnauthorizedException(messages.errors.token.missing);
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      userId: string;
      tokenVersion?: number;
      exp?: number;
    };

    const user = await UserModel.findOne({
      where: { id: decoded.userId },
      //relations: ["libraries"],
    });

    if (!user) {
      throw new NotFoundException(messages.errors.notFound.user);
    }

    // Reject tokens issued before a password change or forced logout
    if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== user.tokenVersion) {
      throw new UnauthorizedException(messages.errors.token.invalid);
    }

    // Check library access if route involves a library
    // const libraryId = request.params?.libraryId || request.body?.libraryId;
    // if (user.type !== UserType.ADMIN && libraryId) {
    //   const hasAccess = user.userLibraries?.some(
    //     (lib) => lib.library && lib.library.id === libraryId
    //   );
    //   if (!hasAccess) {
    //     throw new Error(messages.errors.token.noAccess);
    //   }
    // }

    // Check remote access
    const ip = getClientIp(request);
    // "Access from outside the local network": the devices of the local network always can
    if (!isLocalNetworkAddress(ip) && !user.allowRemote) {
      throw new UnauthorizedException(messages.errors.token.noRemoteAccess);
    }

    // Check session limit (omitted in original tsoa auth for simplicity)

    maybeAttachRefreshedToken(request, decoded, user);

    return user;
  } catch (err) {
    logger.error(err, '[Authentication] Error');
    throw new UnauthorizedException(messages.errors.token.invalid);
  }
}

async function authenticateFast(request: Request): Promise<UserDTO> {
  const token = getTokenFromRequest(request);
  if (!token) {
    throw new UnauthorizedException(messages.errors.token.missing);
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      userId: string;
      tokenVersion?: number;
      exp?: number;
    };
    const user = await UserModel.findOne({ where: { id: decoded.userId } });
    if (!user) {
      throw new UnauthorizedException(messages.errors.token.invalid);
    }

    // Reject tokens issued before a password change or forced logout
    if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== user.tokenVersion) {
      throw new UnauthorizedException(messages.errors.token.invalid);
    }

    const ip = getClientIp(request);
    // "Access from outside the local network": the devices of the local network always can
    if (!isLocalNetworkAddress(ip) && !user.allowRemote) {
      throw new UnauthorizedException(messages.errors.token.noRemoteAccess);
    }

    maybeAttachRefreshedToken(request, decoded, user);

    return user;
  } catch (err) {
    logger.error(err, '[Authentication] Error');
    throw new UnauthorizedException(messages.errors.token.invalid);
  }
}

async function authenticateAdmin(request: Request): Promise<UserDTO> {
  const token = getTokenFromRequest(request);
  if (!token) {
    throw new UnauthorizedException(messages.errors.token.missing);
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      userId: string;
      type: string;
      tokenVersion?: number;
    };
    const user = await UserModel.findOne({ where: { id: decoded.userId } });
    if (!user) {
      throw new UnauthorizedException(messages.errors.token.invalid);
    }

    // Reject tokens issued before a password change or forced logout
    if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== user.tokenVersion) {
      throw new UnauthorizedException(messages.errors.token.invalid);
    }

    if (user.type !== UserType.ADMIN) {
      throw new ForbiddenException(messages.errors.token.noAccess);
    }
    return user;
  } catch (err) {
    if (err instanceof HttpException && err.statusCode === HTTPCodes.FORBIDDEN) throw err; // 403 must not look like an expired session (401)
    logger.error(err, '[Authentication] Error');
    throw new UnauthorizedException(messages.errors.token.invalid);
  }
}

async function authenticateManagement(request: Request): Promise<UserDTO | null> {
  const ip = getClientIp(request);
  const isLocal = isLoopback(ip);

  const token = getTokenFromRequest(request) ?? undefined;

  // Local request: allow access
  if (isLocal) {
    if (token) {
      try {
        const decoded = jwt.verify(token, getJwtSecret()) as { userId: string };
        const user = await UserModel.findOne({
          where: { id: decoded.userId },
        });
        if (user) {
          // Being on the same machine does not turn a regular user into an administrator
          if (user.type !== UserType.ADMIN) {
            throw new ForbiddenException(messages.errors.token.noAccess);
          }
          return user;
        }
      } catch (e) {
        if (e instanceof HttpException && e.statusCode === HTTPCodes.FORBIDDEN) throw e;
      }
    }
    return null; // Allow local access without user
  }

  // Remote request: check token and admin user
  if (!token) {
    throw new UnauthorizedException(messages.errors.token.missing);
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as { userId: string };
    const user = await UserModel.findOne({ where: { id: decoded.userId } });
    if (!user) {
      throw new UnauthorizedException(messages.errors.token.invalid);
    }

    if (user.type === UserType.ADMIN) {
      return user;
    }

    throw new ForbiddenException(messages.errors.token.noAccess);
  } catch (err) {
    if (err instanceof HttpException && err.statusCode === HTTPCodes.FORBIDDEN) throw err; // 403 must not look like an expired session (401)
    logger.error(err, '[Authentication] Error');
    throw new UnauthorizedException(messages.errors.token.invalid);
  }
}

/**
 * User administration. Requires an administrator session; the only exception is the very first
 * user of a fresh server, which can be created from the local machine without any session.
 */
async function authenticateUserManagement(request: Request): Promise<UserDTO | null> {
  const token = getTokenFromRequest(request);

  if (token) {
    try {
      const decoded = jwt.verify(token, getJwtSecret()) as {
        userId: string;
        tokenVersion?: number;
      };
      const user = await UserModel.findOne({ where: { id: decoded.userId } });
      if (!user) throw new UnauthorizedException(messages.errors.token.invalid);

      if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== user.tokenVersion) {
        throw new UnauthorizedException(messages.errors.token.invalid);
      }
      if (user.type !== UserType.ADMIN) {
        throw new ForbiddenException(messages.errors.token.noAccess);
      }
      return user;
    } catch (err) {
      if (err instanceof HttpException && err.statusCode === HTTPCodes.FORBIDDEN) throw err;
      logger.error(err, '[Authentication] Error');
      throw new UnauthorizedException(messages.errors.token.invalid);
    }
  }

  // No session: only the initial setup of an empty server is allowed
  if (isLoopback(getClientIp(request)) && (await UserModel.count()) === 0) {
    return null;
  }

  throw new UnauthorizedException(messages.errors.token.missing);
}

// Auxiliary functions

/**
 * Returns the client IP address resolved by Express.
 * Relies on Express's built-in trust proxy logic — never reads X-Forwarded-For directly,
 * which prevents IP spoofing via crafted headers.
 */
function getClientIp(req: Request): string {
  return req.ip || req.socket?.remoteAddress || '';
}

function isLoopback(ip: string): boolean {
  if (!ip) return false;
  if (ip === '::1' || ip === '127.0.0.1') return true;
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.replace('::ffff:', '');
    if (mapped === '127.0.0.1' || mapped.startsWith('127.')) return true;
  }
  if (ip.startsWith('::1')) return true;
  if (ip.startsWith('127.')) return true;
  return false;
}

// WebSocket

/** Subprotocol carrying the session token, for clients without cookies: `bearer.<token>` */
const SOCKET_TOKEN_PROTOCOL_PREFIX = 'bearer.';

/**
 * Session token of a WebSocket upgrade. Browsers send the session cookie but cannot add an
 * Authorization header: other clients pass the token as a subprotocol (or the header, when they
 * can set it).
 */
function getSocketToken(req: IncomingMessage): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === 'token' && value.length > 0) return decodeURIComponent(value.join('='));
  }

  const protocols = String(req.headers['sec-websocket-protocol'] ?? '').split(',');
  const fromProtocol = protocols
    .map((protocol) => protocol.trim())
    .find((protocol) => protocol.startsWith(SOCKET_TOKEN_PROTOCOL_PREFIX));
  if (fromProtocol) return fromProtocol.slice(SOCKET_TOKEN_PROTOCOL_PREFIX.length);

  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
}

/** Whether a WebSocket upgrade comes with a valid session, under the same rules as the API */
export async function authenticateSocket(req: IncomingMessage): Promise<boolean> {
  const token = getSocketToken(req);
  if (!token) return false;

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as { userId: string; tokenVersion?: number };
    const user = await UserModel.findOne({ where: { id: decoded.userId } });
    if (!user) return false;
    if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== user.tokenVersion) {
      return false;
    }
    return isLocalNetworkAddress(req.socket.remoteAddress ?? '') || user.allowRemote;
  } catch {
    return false;
  }
}
