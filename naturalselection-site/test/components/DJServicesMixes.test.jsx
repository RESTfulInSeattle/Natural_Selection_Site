import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import DJServicesMixes from '@/components/DJServicesMixes';
import { AudioProvider } from '@/context/AudioContext';

describe('DJServicesMixes component', () => {
  it('renders clean category tabs for Disco, 80s, 90s, and Top 40', () => {
    render(
      <AudioProvider>
        <DJServicesMixes />
      </AudioProvider>
    );

    expect(screen.getByRole('tab', { name: 'Disco' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: '80s' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: '90s' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'Top 40' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByText('Natural Selection Disco')).toBeInTheDocument();
    expect(screen.queryByText('Natural Selection 80s')).not.toBeInTheDocument();
  });

  it('switches active mix player when clicking tabs', () => {
    render(
      <AudioProvider>
        <DJServicesMixes />
      </AudioProvider>
    );

    fireEvent.click(screen.getByRole('tab', { name: '80s' }));
    expect(screen.getByRole('tab', { name: '80s' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Natural Selection 80s')).toBeInTheDocument();
    expect(screen.queryByText('Natural Selection Disco')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: '90s' }));
    expect(screen.getByText('Natural Selection 90s')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Top 40' }));
    expect(screen.getByText('Natural Selection Top 40')).toBeInTheDocument();
  });
});
