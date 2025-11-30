import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { User } from '../models/User';
import { withCorrelationId } from '../utils/logger';
import { correlationId as correlationIdMw } from '../middleware/correlationId';

const router = Router();

function validateEmail(email: string) {
  return typeof email === 'string' && /.+@.+\..+/.test(email);
}

function createAccessToken(userId: string, roles: string[] = []) {
  const secret = process.env.JWT_SECRET as jwt.Secret | undefined;
  const ttl = process.env.JWT_TTL || '15m';
  if (!secret) throw new Error('JWT secret not configured');
  const options: SignOptions = { expiresIn: ttl as any };
  return jwt.sign({ userId, roles }, secret, options);
}

function createRefreshToken(userId: string) {
  const secret = (process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET) as jwt.Secret | undefined;
  const ttl = process.env.JWT_REFRESH_TTL || '7d';
  if (!secret) throw new Error('JWT refresh secret not configured');
  const options: SignOptions = { expiresIn: ttl as any, audience: 'refresh' };
  return jwt.sign({ userId }, secret, options);
}

router.post('/api/auth/register', correlationIdMw, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const { email, password } = req.body || {};
    if (!validateEmail(email) || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: { message: 'Invalid email or password too short' }, correlationId: cid });
    }
    const existing = await User.findOne({ email } as any);
    if (existing) {
      return res.status(409).json({ error: { message: 'Email already registered' }, correlationId: cid });
    }
    const id = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ id, email: email.toLowerCase(), passwordHash, roles: [], createdAt: new Date(), updatedAt: new Date() } as any);
    logger.info({ userId: user.id, email: user.email }, 'User registered');
    return res.status(201).json({ correlationId: cid, user: { id: user.id, email: user.email } });
  } catch (err: any) {
    return res.status(500).json({ error: { message: err?.message || 'Internal Server Error' }, correlationId: cid });
  }
});

router.post('/api/auth/login', correlationIdMw, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const { email, password } = req.body || {};
    if (!validateEmail(email) || typeof password !== 'string') {
      return res.status(400).json({ error: { message: 'Invalid credentials' }, correlationId: cid });
    }
    const user = await User.findOne({ email: email.toLowerCase() } as any);
    if (!user) return res.status(401).json({ error: { message: 'Invalid credentials' }, correlationId: cid });
    const ok = await bcrypt.compare(password, (user as any).passwordHash);
    if (!ok) return res.status(401).json({ error: { message: 'Invalid credentials' }, correlationId: cid });

    const accessToken = createAccessToken((user as any).id, (user as any).roles || []);
    const refreshToken = createRefreshToken((user as any).id);
    const refreshHash = await bcrypt.hash(refreshToken, 10);
    (user as any).refreshTokenHash = refreshHash;
    (user as any).updatedAt = new Date();
    await user.save();
    logger.info({ userId: (user as any).id }, 'User logged in');
    return res.status(200).json({ correlationId: cid, accessToken, refreshToken, user: { id: (user as any).id, email: (user as any).email } });
  } catch (err: any) {
    return res.status(500).json({ error: { message: err?.message || 'Internal Server Error' }, correlationId: cid });
  }
});

router.post('/api/auth/refresh', correlationIdMw, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  const logger = withCorrelationId(cid);
  try {
    const { refreshToken } = req.body || {};
    if (typeof refreshToken !== 'string') return res.status(400).json({ error: { message: 'Missing refreshToken' }, correlationId: cid });
    const secret = (process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET) as jwt.Secret | undefined;
    if (!secret) return res.status(500).json({ error: { message: 'JWT refresh secret not configured' }, correlationId: cid });
    let decoded: any;
    try {
      decoded = jwt.verify(refreshToken, secret, { audience: 'refresh' });
    } catch {
      return res.status(401).json({ error: { message: 'Invalid refresh token' }, correlationId: cid });
    }
    const user = await User.findOne({ id: decoded.userId } as any);
    if (!user || !(user as any).refreshTokenHash) return res.status(401).json({ error: { message: 'Invalid refresh token' }, correlationId: cid });
    const ok = await bcrypt.compare(refreshToken, (user as any).refreshTokenHash);
    if (!ok) return res.status(401).json({ error: { message: 'Invalid refresh token' }, correlationId: cid });
    // rotate refresh
    const newAccess = createAccessToken((user as any).id, (user as any).roles || []);
    const newRefresh = createRefreshToken((user as any).id);
    (user as any).refreshTokenHash = await bcrypt.hash(newRefresh, 10);
    (user as any).updatedAt = new Date();
    await user.save();
    logger.info({ userId: (user as any).id }, 'Refresh token rotated');
    return res.status(200).json({ correlationId: cid, accessToken: newAccess, refreshToken: newRefresh });
  } catch (err: any) {
    return res.status(500).json({ error: { message: err?.message || 'Internal Server Error' }, correlationId: cid });
  }
});

router.post('/api/auth/logout', correlationIdMw, async (req: Request, res: Response) => {
  const cid = (req as any).correlationId as string;
  try {
    const { userId } = req.body || {};
    if (!userId) return res.status(400).json({ error: { message: 'Missing userId' }, correlationId: cid });
    const user = await User.findOne({ id: userId } as any);
    if (user) {
      (user as any).refreshTokenHash = null;
      (user as any).updatedAt = new Date();
      await user.save();
    }
    return res.status(200).json({ correlationId: cid, message: 'Logged out' });
  } catch (err: any) {
    return res.status(500).json({ error: { message: err?.message || 'Internal Server Error' }, correlationId: cid });
  }
});

export default router;
