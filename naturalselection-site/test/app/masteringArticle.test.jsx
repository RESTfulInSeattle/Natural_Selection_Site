import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import Mastering from '@/app/mastering/page';
import StreamingLoudnessNormalizationPage from '@/app/mastering/streaming-loudness-normalization/page';

describe('Mastering Articles & Streaming Loudness Guide', () => {
  it('links Mastering landing page article card to /mastering/streaming-loudness-normalization', () => {
    render(<Mastering />);

    expect(
      screen.getByRole('heading', { name: /Mastering Articles & Guides/i })
    ).toBeInTheDocument();

    const articleLink = screen
      .getByRole('heading', { name: /Automatic Volume Leveling & Your Master/i })
      .closest('a');
    expect(articleLink).toHaveAttribute('href', '/mastering/streaming-loudness-normalization');
  });

  it('renders Streaming Loudness Normalization article with platform specs, impacts, and references', () => {
    render(<StreamingLoudnessNormalizationPage />);

    expect(
      screen.getByRole('heading', {
        name: /Automatic Volume Leveling: How Spotify & Apple Music Affect the Sound of Your Song/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /How Prevalent Is Automatic Volume Leveling\?/i })
    ).toBeInTheDocument();
    expect(screen.getAllByText(/-14 LUFS/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Sound Check/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/ITU-R BS\.1770-4/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Back to Mastering Services/i })).toHaveAttribute(
      'href',
      '/mastering'
    );
    expect(screen.getByRole('link', { name: /Get Mastering Quote/i })).toHaveAttribute(
      'href',
      '/contact'
    );
  });
});
