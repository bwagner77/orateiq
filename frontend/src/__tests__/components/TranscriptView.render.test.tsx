import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';
import TranscriptView from '../../components/TranscriptView';

describe('TranscriptView (render)', () => {
  // Ensure cleanup to prevent hanging handles
  afterEach(() => {
    cleanup();
  });
  it('shows word count and confidence', () => {
    render(<TranscriptView transcript={{ text: 'Hello world', wordCount: 2, confidence: 0.87 }} />);
    expect(screen.getByText(/2 words/)).toBeInTheDocument();
    expect(screen.getByText(/87.0% confidence/)).toBeInTheDocument();
  });
});
