import { Request, Response, NextFunction } from 'express';

export function authenticate(req: Request, res: Response, next: NextFunction) {
  // Placeholder: implement JWT verification in later phase
  // For now, allow all and attach a demo user
  (req as any).user = { userId: 'demo-user' };
  next();
}
