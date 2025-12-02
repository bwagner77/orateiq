import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import UploadModal from '../../components/UploadModal';

describe('UploadModal (render)', () => {
  it('renders title and disabled upload button initially', () => {
    render(<UploadModal onClose={() => {}} />);
    expect(screen.getByText(/Upload Recording/i)).toBeInTheDocument();
    const uploadBtn = screen.getByRole('button', { name: /Upload/i });
    expect(uploadBtn).toBeDisabled();
  });
});
