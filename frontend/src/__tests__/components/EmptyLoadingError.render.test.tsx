import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import EmptyState from '../../components/EmptyState';
import Loading from '../../components/Loading';
import ErrorMessage from '../../components/ErrorMessage';

describe('Utility components (render)', () => {
  it('renders EmptyState with action', () => {
    const handler = vi.fn();
    render(<EmptyState title="None" message="No data" actionLabel="Do It" onAction={handler} />);
    fireEvent.click(screen.getByRole('button', { name: /Do It/i }));
    expect(handler).toHaveBeenCalled();
  });

  it('renders Loading with default label', () => {
    render(<Loading />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('renders ErrorMessage', () => {
    render(<ErrorMessage message="Bad" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Bad');
  });
});
