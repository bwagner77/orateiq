import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import FeedbackPanel from '../../components/FeedbackPanel';

const sample = {
  overallScore: 7.2,
  pacingScore: 6.5,
  toneScore: 8.1,
  clarityScore: 7.9,
  sentimentScore: 0.2,
  languageComplexity: 5.4,
  comments: 'Well structured talk. Pace slightly quick in middle section.',
  strengths: ['Clear opening', 'Good vocal variety'],
  improvements: ['Slow down during complex points'],
  recommendations: ['Practice transitions', 'Add summary slide'],
  modelVersion: 'gpt-4o-mini',
  generatedAt: new Date().toISOString(),
};

describe('FeedbackPanel', () => {
  it('renders loading skeleton', () => {
    render(<FeedbackPanel loading />);
    const skeleton = screen.getByTestId('feedback-skeleton');
    expect(skeleton).toBeInTheDocument();
  });

  it('renders unavailable message when no feedback', () => {
    render(<FeedbackPanel feedback={null} />);
    expect(screen.getByText(/Feedback not available/i)).toBeInTheDocument();
  });

  it('renders error state', () => {
    render(<FeedbackPanel feedback={{ error: 'fail' }} />);
    expect(screen.getByText(/temporarily unavailable/i)).toBeInTheDocument();
  });

  it('renders scores and sections', () => {
    render(<FeedbackPanel feedback={sample} mode="practice" />);
    expect(screen.getByText('Overall Score')).toBeInTheDocument();
    expect(screen.getByText(/Clear opening/)).toBeInTheDocument();
    expect(screen.getByText(/Areas for Improvement/)).toBeInTheDocument();
    expect(screen.getByText(/Recommendations/)).toBeInTheDocument();
  });
});