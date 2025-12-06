import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import '@testing-library/jest-dom';
import { formatDate } from '../../utils/formatDate';
import { formatDuration } from '../../utils/formatDuration';

describe('format utils', () => {
  const fixedDate = new Date('2024-01-05T12:00:00Z');
  let realToLocale: any;

  beforeAll(() => {
    // Freeze system time for deterministic behavior
    vi.useFakeTimers();
    vi.setSystemTime(fixedDate);
    // Mock toLocaleDateString to a deterministic output
    realToLocale = Date.prototype.toLocaleDateString;
    // Use fixed locale and options
    Date.prototype.toLocaleDateString = function () {
      // Create ISO yyyy-mm-dd output deterministically
      const year = this.getUTCFullYear();
      const month = String(this.getUTCMonth() + 1).padStart(2, '0');
      const day = String(this.getUTCDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    } as any;
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  afterAll(() => {
    // Restore mocks
    Date.prototype.toLocaleDateString = realToLocale;
    vi.useRealTimers();
  });
  it('formatDate handles Date and ISO string deterministically', () => {
    const d = new Date('2024-01-05T12:00:00Z');
    const a = formatDate(d);
    const b = formatDate('2024-01-05T12:00:00Z');
    expect(a).toBe('2024-01-05');
    expect(b).toBe('2024-01-05');
  });
  it('formatDuration pads seconds', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(5)).toBe('0:05');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3605)).toBe('60:05');
  });
});
