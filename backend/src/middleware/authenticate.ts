import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

type JwtPayload = {
  userId: string;
  roles?: string[];
  iat?: number;
  exp?: number;
};

export function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = req.headers.authorization || '';
    const [scheme, token] = auth.split(' ');
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ error: { message: 'Unauthorized' } });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({ error: { message: 'JWT secret not configured' } });
    }

    const decoded = jwt.verify(token, secret) as JwtPayload;
    if (!decoded || !decoded.userId) {
      return res.status(401).json({ error: { message: 'Invalid token' } });
    }

    (req as any).user = { userId: decoded.userId, roles: decoded.roles || [] };
    next();
  } catch (err) {
    return res.status(401).json({ error: { message: 'Unauthorized' } });
  }
}
