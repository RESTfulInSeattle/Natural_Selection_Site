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

  it('toggles open, switches providers, validates inputs, runs vibe search, and triggers dig/crate actions', async () => {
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

    // Attempting to run without an API key shows validation message
    const runBtn = screen.getByRole('button', { name: /Run Vibe \/ Room Search/i });
    fireEvent.click(runBtn);
    expect(screen.getByText(/Enter your own LLM API key above/i)).toBeInTheDocument();

    // Switch provider to custom openai-compatible, set baseUrl, then back to openai
    const providerSelect = screen.getByLabelText('Provider');
    fireEvent.change(providerSelect, { target: { value: 'openai-compatible' } });
    fireEvent.change(screen.getByPlaceholderText(/openrouter\.ai/i), {
      target: { value: 'https://openrouter.ai/api/v1' },
    });
    fireEvent.change(providerSelect, { target: { value: 'openai' } });

    const keyInput = screen.getByPlaceholderText(/sk-/i);
    fireEvent.change(keyInput, { target: { value: 'sk-test-123' } });

    // Running Vibe mode with empty prompt shows validation error
    fireEvent.click(runBtn);
    expect(screen.getByText(/Describe a vibe, BPM, room energy/i)).toBeInTheDocument();

    // Fill vibe prompt and submit via Enter key
    const promptBox = screen.getByLabelText('AI crate prompt');
    fireEvent.change(promptBox, { target: { value: '120 BPM Detroit house' } });
    fireEvent.keyDown(promptBox, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(screen.getByText('Deep late-night selections.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Run Vibe \/ Room Search/i })).not.toBeDisabled();
    });
    expect(screen.getByText(/Shades of Jae/i)).toBeInTheDocument();

    // Trigger + Crate and Dig actions on the recommendation card
    fireEvent.click(screen.getByRole('button', { name: /\+ Crate/i }));
    expect(onToggleCrateItem).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /^Dig$/i }));
    expect(onDigTrack).toHaveBeenCalledWith('Shades of Jae', 'Moodymann');

    // Error handling when API returns non-ok
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Rate limited' }),
    });
    fireEvent.click(screen.getByRole('button', { name: /Run Vibe \/ Room Search/i }));
    await waitFor(() => {
      expect(screen.getByText('Rate limited')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Run Vibe \/ Room Search/i })).not.toBeDisabled();
    });

    // Switch through all AI mode tabs
    fireEvent.click(screen.getByRole('tab', { name: /Before & After/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Label & Scene Notes/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Crate Gap Analyzer/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Vibe \/ Room Search/i }));

    // Toggle Show key, Remember key in localStorage, save settings, and clear saved key
    fireEvent.click(screen.getByRole('button', { name: /^Show$/i }));
    fireEvent.click(screen.getByLabelText(/Remember key in localStorage/i));
    fireEvent.click(screen.getByRole('button', { name: /Save Key Settings/i }));
    expect(window.localStorage.getItem('ns-dig-this-ai-key')).toBe('sk-test-123');

    fireEvent.click(screen.getByRole('button', { name: /API Key Settings/i }));
    fireEvent.click(screen.getByRole('button', { name: /Clear Saved Key/i }));
    expect(window.localStorage.getItem('ns-dig-this-ai-key')).toBeNull();
  });

  it('validates missing active track and empty crate bag for track/crate modes', () => {
    window.sessionStorage.setItem('ns-dig-this-ai-key', 'sk-saved-session');
    render(
      <DigThisAiPartner
        activeTrack={null}
        crateItems={[]}
        isOpen={true}
        onOpenChange={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: /Before & After/i }));
    fireEvent.click(screen.getByRole('button', { name: /Run Before & After/i }));
    expect(screen.getByText(/Dig a track first/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Crate Gap Analyzer/i }));
    fireEvent.click(screen.getByRole('button', { name: /Run Crate Gap Analyzer/i }));
    expect(screen.getByText(/Add at least one track to your Crate Bag/i)).toBeInTheDocument();
  });
});
