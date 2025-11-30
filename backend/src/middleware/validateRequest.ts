import { Request, Response, NextFunction } from 'express';

export type ValidationRule = {
  field: string;
  check: (value: any, req: Request) => boolean;
  message: string;
};

export function validate(rules: ValidationRule[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const errors: { field: string; message: string }[] = [];
    for (const rule of rules) {
      const value = (req as any).body?.[rule.field] ?? (req as any).params?.[rule.field];
      if (!rule.check(value, req)) {
        errors.push({ field: rule.field, message: rule.message });
      }
    }
    if (errors.length) {
      const topMessage = errors.length === 1 ? errors[0].message : 'Validation failed';
      return res.status(400).json({ error: { message: topMessage, details: errors } });
    }
    return next();
  };
}

// Convenience helpers
export const isOptionalString = (max: number) => (v: any) => v === undefined || v === null || (typeof v === 'string' && v.length <= max);
export const isRequiredString = (max: number) => (v: any) => typeof v === 'string' && v.length > 0 && v.length <= max;

