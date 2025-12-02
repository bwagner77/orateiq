import { describe, it, expect } from 'vitest';
import { formatDate } from '../../utils/formatDate';
import { formatDuration } from '../../utils/formatDuration';

describe('format utils', () => {
  it('formatDate handles Date and ISO string', () => {
    const d = new Date('2024-01-05T12:00:00Z');
    const a = formatDate(d);
    const b = formatDate('2024-01-05T12:00:00Z');
    expect(a).toBe(b);
  });
  it('formatDuration pads seconds', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(5)).toBe('0:05');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3605)).toBe('60:05');
  });
});
