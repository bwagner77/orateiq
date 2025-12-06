import { describe, it, expect } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { axe } from 'jest-axe';
import Dashboard from '../../pages/Dashboard';

// API mocks align with existing render test behavior
vi.mock('../../api/speeches', () => ({
  listSpeeches: vi.fn().mockResolvedValue({ speeches: [], pagination: { totalPages: 1 } }),
  restoreSpeech: vi.fn(),
  deleteSpeech: vi.fn()
}));

describe('Dashboard (a11y)', () => {
  it('has no detectable accessibility violations', async () => {
    const { container } = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    // Wait for initial data fetch resolution
    await act(async () => {});

    const results = await axe(container);
    // Basic assertion to ensure axe returns results; jest-axe matcher is added via setup if available
    expect(results.violations.length).toBe(0);
  });
});
