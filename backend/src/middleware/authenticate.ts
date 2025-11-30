import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { withCorrelationId } from '../utils/logger';

type JwtPayload = {
  userId: string;
  email?: string;
  roles?: string[];
  iat?: number;
  exp?: number;
};

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const cid = (req as any).correlationId as string | undefined;
  const logger = withCorrelationId(cid || 'auth');
  try {
    const auth = req.headers.authorization || '';
    const [scheme, token] = auth.split(' ');
    if (scheme !== 'Bearer' || !token) {
      logger.warn({ reason: 'missing_or_malformed_header' }, 'Auth failed');
      return res.status(401).json({ error: { message: 'Unauthorized' }, correlationId: cid });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      logger.error({ reason: 'missing_secret' }, 'JWT secret not configured');
      return res.status(500).json({ error: { message: 'JWT secret not configured' }, correlationId: cid });
    }

    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(token, secret) as JwtPayload;
    } catch (e: any) {
      logger.warn({ reason: 'verify_failed', err: e?.message }, 'Auth failed');
      return res.status(401).json({ error: { message: 'Unauthorized' }, correlationId: cid });
    }
    if (!decoded || !decoded.userId) {
      logger.warn({ reason: 'missing_userId' }, 'Auth failed');
      return res.status(401).json({ error: { message: 'Unauthorized' }, correlationId: cid });
    }

    (req as any).user = { userId: decoded.userId, email: decoded.email || '', roles: decoded.roles || [], iat: decoded.iat, exp: decoded.exp };
    next();
  } catch (err: any) {
    logger.error({ reason: 'unexpected', err: err?.message }, 'Auth error');
    return res.status(401).json({ error: { message: 'Unauthorized' }, correlationId: cid });
  }
}
