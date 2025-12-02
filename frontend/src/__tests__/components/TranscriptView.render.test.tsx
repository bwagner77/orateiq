import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import TranscriptView from '../../components/TranscriptView';

describe('TranscriptView (render)', () => {
  it('shows word count and confidence', () => {
    render(<TranscriptView transcript={{ text: 'Hello world', wordCount: 2, confidence: 0.87 }} />);
    expect(screen.getByText(/2 words/)).toBeInTheDocument();
    expect(screen.getByText(/87.0% confidence/)).toBeInTheDocument();
  });
});
