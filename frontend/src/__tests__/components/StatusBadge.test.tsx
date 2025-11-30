import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
afterEach(() => {
  cleanup();
});
import StatusBadge, { STATUS_MAP } from '../../components/StatusBadge';

describe('StatusBadge', () => {
  Object.entries(STATUS_MAP).forEach(([status, cfg]) => {
    it(`renders ${status} status`, () => {
      render(<StatusBadge status={status} />);
      const badge = screen.getByTestId('status-badge');
      expect(badge).toHaveTextContent(cfg.text);
    });
  });

  it('falls back for unknown status', () => {
    render(<StatusBadge status="mystery" />);
    const badge = screen.getByTestId('status-badge');
    expect(badge).toHaveTextContent('mystery');
  });
});
