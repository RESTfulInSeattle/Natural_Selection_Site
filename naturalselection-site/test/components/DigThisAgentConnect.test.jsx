import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DigThisAgentConnect from '@/components/DigThisAgentConnect';

describe('DigThisAgentConnect component', () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('opens drawer, switches client config tabs, and copies MCP config & endpoint', async () => {
    render(<DigThisAgentConnect />);

    // Open the agent panel
    const toggleBtn = screen.getByRole('button', { name: /Connect|MCP|Open/i });
    fireEvent.click(toggleBtn);

    // Switch through all agent tabs
    for (const tabLabel of [/Cursor/i, /Claude/i, /Codex/i, /Antigravity/i]) {
      const btn = screen.queryByRole('button', { name: tabLabel });
      if (btn) fireEvent.click(btn);
    }

    // Copy snippet / endpoint buttons
    const copyButtons = screen.getAllByRole('button', { name: /Copy/i });
    for (const btn of copyButtons) {
      fireEvent.click(btn);
    }
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });
  });
});
