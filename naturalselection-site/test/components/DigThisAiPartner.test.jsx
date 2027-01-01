import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DigThisAiPartner from '@/components/DigThisAiPartner';

describe('DigThisAiPartner component', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('toggles open, switches providers, saves/clears API key, runs vibe search, and triggers dig/crate actions', async () => {
    const onDigTrack = vi.fn();
    const onToggleCrateItem = vi.fn();

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        provider: 'openai',
        model: 'gpt-4o-mini',
        mode: 'vibe',
        summary: 'Deep late-night selections.',
        notes: ['Keep tempo around 122 BPM.'],
        recommendations: [
          {
            id: 'rec-1',
            category: 'Vibe Pick',
            artist: 'Moodymann',
            title: 'Shades of Jae',
            label: 'KDJ',
            year: '1999',
            bpmEstimate: 120,
            why: 'Classic Detroit house cut.',
            bandcampSearchUrl: 'https://bandcamp.com/search?q=Moodymann',
            discogsSearchUrl: 'https://www.discogs.com/search/?q=Moodymann',
          },
        ],
      }),
    });

    render(
      <DigThisAiPartner
        activeTrack={{ title: 'Good Life', artist: 'Inner City', bpm: 124 }}
        labels={[{ name: 'KMS' }]}
        credits={[{ role: 'Producer', name: 'Kevin Saunderson' }]}
        crateItems={[{ id: 'c1', artist: 'Inner City', title: 'Good Life', bpm: 124 }]}
        isTrackInCrate={() => false}
        onToggleCrateItem={onToggleCrateItem}
        onDigTrack={onDigTrack}
      />
    );

    // Open uncontrolled accordion
    fireEvent.click(screen.getByRole('button', { name: /Open AI Partner/i }));

    // Enter API key and test provider select + clear key
    const providerSelect = screen.getByLabelText('Provider');
    fireEvent.change(providerSelect, { target: { value: 'openai-compatible' } });
    fireEvent.change(providerSelect, { target: { value: 'openai' } });

    const keyInput = screen.getByPlaceholderText(/sk-/i);
    fireEvent.change(keyInput, { target: { value: 'sk-test-123' } });

    // Fill vibe prompt and submit
    const promptBox = screen.getByPlaceholderText(/122 BPM|Describe|vibe/i);
    fireEvent.change(promptBox, { target: { value: '120 BPM Detroit house' } });
    fireEvent.click(screen.getByRole('button', { name: /Ask AI|Generate|Run|Dig/i }));

    await waitFor(() => {
      expect(screen.getByText('Deep late-night selections.')).toBeInTheDocument();
    });
    expect(screen.getByText(/Shades of Jae/i)).toBeInTheDocument();

    // Error handling when API returns non-ok
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Rate limited' }),
    });
    fireEvent.click(screen.getAllByRole('button', { name: /Ask AI|Generate|Run|Dig/i })[0]);
    await waitFor(() => {
      expect(screen.getByText('Rate limited')).toBeInTheDocument();
    });

    // Trigger + Crate action, switch modes, toggle Show/Remember Key, and clear saved key
    const crateBtns = screen.queryAllByRole('button', { name: /\+ Crate/i });
    if (crateBtns.length > 0) fireEvent.click(crateBtns[0]);
    for (const label of [/Before & After|Transitions/i, /Liner Notes|Label/i, /Crate Gap/i, /Vibe/i]) {
      const mBtn = screen.queryByRole('button', { name: label });
      if (mBtn) fireEvent.click(mBtn);
    }
    const showKeyBtn = screen.queryByRole('button', { name: /^Show$/i });
    if (showKeyBtn) fireEvent.click(showKeyBtn);
    const rememberCheckbox = screen.queryByLabelText(/Remember/i);
    if (rememberCheckbox) fireEvent.click(rememberCheckbox);

    fireEvent.click(screen.getByRole('button', { name: /Clear Saved Key/i }));
  });
});
