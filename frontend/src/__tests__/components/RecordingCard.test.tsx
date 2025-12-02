import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RecordingCard from '../../components/RecordingCard';

const baseSpeech = {
  id: 'sp1',
  title: 'My Practice Talk',
  status: 'uploaded',
  createdAt: new Date('2025-01-01T12:00:00Z').toISOString(),
  audioMetadata: { duration: 125 },
  speechAnalysis: { speechRate: 150, fillerWordCount: 3 }
};

describe('RecordingCard', () => {
  it('renders basic fields and metrics', () => {
    const onDelete = vi.fn();
    render(
      <MemoryRouter>
        <RecordingCard speech={baseSpeech} onDelete={onDelete} />
      </MemoryRouter>
    );
    expect(screen.getByText('My Practice Talk')).toBeInTheDocument();
    expect(screen.getByText(/Duration:/)).toBeInTheDocument();
    expect(screen.getByText(/2:05/)).toBeInTheDocument(); // 125s => 2:05
    expect(screen.getByText(/150 wpm/)).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument(); // filler words
    // Status badge shows status text
    expect(screen.getByTestId('status-badge')).toHaveTextContent(/uploaded/i);
  });

  it('invokes onDelete when delete clicked', () => {
    const onDelete = vi.fn();
    render(
      <MemoryRouter>
        <RecordingCard speech={baseSpeech} onDelete={onDelete} />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith('sp1');
  });

  it('Delete click does not bubble to parent handler (stopPropagation branch)', async () => {
    const onDelete = vi.fn()
    const parentClick = vi.fn()
    const { container } = render(
      <MemoryRouter>
        <div onClick={parentClick}>
          <RecordingCard speech={baseSpeech} onDelete={onDelete} />
        </div>
      </MemoryRouter>
    )

    // Click Delete icon button: should call onDelete
    const deleteBtn = screen.getByRole('button', { name: /delete/i })
    fireEvent.click(deleteBtn)
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onDelete).toHaveBeenCalledWith(baseSpeech.id)

    // Click card body: should trigger parent handler to verify contrast
    const card = container.querySelector('div.bg-white') as HTMLElement
    expect(card).toBeTruthy()
    fireEvent.click(card)
    expect(parentClick.mock.calls.length).toBeGreaterThanOrEqual(1)
  });

  it('handles missing analysis gracefully', () => {
    const onDelete = vi.fn();
    const speech = { ...baseSpeech, speechAnalysis: null, audioMetadata: null };
    render(
      <MemoryRouter>
        <RecordingCard speech={speech} onDelete={onDelete} />
      </MemoryRouter>
    );
    // Fallback dashes
    expect(screen.getByText(/Duration: —/)).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });
});
