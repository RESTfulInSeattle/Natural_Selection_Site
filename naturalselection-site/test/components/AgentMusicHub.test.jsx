import { describe, it, expect, afterEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AgentMusicHubPage from '@/app/dj-tools/agents/page';

describe('Agentic Music Discovery Hub (/dj-tools/agents)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('renders discovery endpoints, MCP config tabs, downloadable SKILL.md cards, and live MCP playground', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        id: 1,
        result: {
          structuredContent: {
            query: 'Ninja Tune',
            count: 1,
            entries: [{ kind: 'label', name: 'Ninja Tune', bandcampUrl: 'https://ninjatune.bandcamp.com' }],
          },
        },
      }),
    });

    render(<AgentMusicHubPage />);

    expect(screen.getByRole('heading', { name: 'Agentic Music Discovery Hub' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /\/llms\.txt/i })).toHaveAttribute('href', '/llms.txt');
    expect(screen.getByRole('link', { name: /\/\.well-known\/mcp\.json/i })).toHaveAttribute(
      'href',
      '/.well-known/mcp.json'
    );

    // Switch client config tabs & copy config
    fireEvent.click(screen.getByRole('button', { name: 'Claude Desktop' }));
    expect(screen.getByText(/mcp-remote/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Copy Config' }));
    await waitFor(() => {
      expect(screen.getByText('Copied Config!')).toBeInTheDocument();
    });
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/api/mcp/music-discovery'));

    // Downloadable SKILL.md links
    const skillLinks = screen.getAllByRole('link', { name: /Download SKILL\.md/i });
    expect(skillLinks).toHaveLength(3);
    expect(skillLinks[0]).toHaveAttribute('href', '/dj-tools/agents/skill.md?download=1');

    // Invalid JSON validation in Live MCP Playground
    const argsBox = screen.getByLabelText(/Tool Arguments \(JSON\)/i);
    fireEvent.change(argsBox, { target: { value: '{bad json' } });
    fireEvent.click(screen.getByRole('button', { name: 'Run Live MCP Tool' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid JSON/i);

    // Valid live MCP call
    fireEvent.change(argsBox, { target: { value: '{"query":"Ninja Tune"}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Run Live MCP Tool' }));
    await waitFor(() => {
      expect(screen.getByText(/JSON-RPC 2\.0 Structured Response/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/ninjatune\.bandcamp\.com/i)).toBeInTheDocument();

    // Artist & Label AI Indexing onboarding form
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({
        ok: true,
        message: 'Added Seattle Bass Lab (https://seattlebasslab.bandcamp.com) to the Find on Bandcamp directory.',
      }),
    });

    expect(
      screen.getByRole('link', { name: /Inspect Open JSON Dataset/i })
    ).toHaveAttribute('href', '/api/open-data/bandcamp-directory.json');

    fireEvent.change(screen.getByLabelText(/Artist Name/i), {
      target: { value: 'Seattle Bass Lab' },
    });
    fireEvent.change(screen.getByLabelText(/Bandcamp URL/i), {
      target: { value: 'https://seattlebasslab.bandcamp.com' },
    });
    fireEvent.change(screen.getByLabelText(/Genres/i), {
      target: { value: 'drum & bass, house' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Index My Bandcamp Storefront' }));

    await waitFor(() => {
      expect(screen.getByText(/Added Seattle Bass Lab/i)).toBeInTheDocument();
    });
  });
});
