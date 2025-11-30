import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

export function correlationId(req: Request, _res: Response, next: NextFunction) {
  const headerId = req.headers['x-correlation-id'];
  const id = (Array.isArray(headerId) ? headerId[0] : headerId) || randomUUID();
  (req as any).correlationId = id;
  next();
}
