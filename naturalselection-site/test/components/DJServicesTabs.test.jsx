import { describe, it, expect, beforeEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DJServicesTabs from '@/components/DJServicesTabs';
import { AudioProvider } from '@/context/AudioContext';

const mockEventCategories = {
  weddings: {
    key: 'weddings',
    title: 'Weddings',
    images: [
      {
        id: 'weddings-1.jpg',
        src: '/images/pages/dj-services/weddings/1.jpg',
        filename: '1.jpg',
        title: 'Ballroom Wedding',
        category: 'weddings',
      },
    ],
  },
};

function renderTabs() {
  return render(
    <AudioProvider>
      <DJServicesTabs eventCategories={mockEventCategories} />
    </AudioProvider>
  );
}

describe('DJServicesTabs component', () => {
  beforeEach(() => {
    window.location.hash = '';
  });

  it('renders Image Gallery, Sample DJ Mixes, Equipment, and Event Planner tabs with Image Gallery active by default', () => {
    renderTabs();

    const galleryTab = screen.getByRole('tab', { name: 'Image Gallery' });
    const mixesTab = screen.getByRole('tab', { name: 'Sample DJ Mixes' });
    const equipmentTab = screen.getByRole('tab', { name: 'Equipment' });
    const plannerTab = screen.getByRole('tab', { name: 'Event Planner' });

    expect(galleryTab).toHaveAttribute('aria-selected', 'true');
    expect(galleryTab).toHaveAttribute('tabindex', '0');
    expect(mixesTab).toHaveAttribute('aria-selected', 'false');
    expect(mixesTab).toHaveAttribute('tabindex', '-1');
    expect(equipmentTab).toHaveAttribute('aria-selected', 'false');
    expect(equipmentTab).toHaveAttribute('tabindex', '-1');
    expect(plannerTab).toHaveAttribute('aria-selected', 'false');
    expect(plannerTab).toHaveAttribute('tabindex', '-1');

    expect(screen.getByText('Ballroom Wedding')).toBeInTheDocument();
  });

  it('switches panels on tab click and updates URL hash', () => {
    renderTabs();

    fireEvent.click(screen.getByRole('tab', { name: 'Sample DJ Mixes' }));
    expect(window.location.hash).toBe('#sample-mixes');
    expect(screen.getByRole('tab', { name: 'Sample DJ Mixes' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Natural Selection Disco')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Equipment' }));
    expect(window.location.hash).toBe('#equipment');
    expect(screen.getByRole('tab', { name: 'Equipment' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Equipment & Capabilities/i)).toBeInTheDocument();
    expect(screen.getByText(/Audio Systems/i)).toBeInTheDocument();
    expect(screen.getByText(/Lighting Systems/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Event Planner' }));
    expect(window.location.hash).toBe('#event-planner');
    expect(screen.getByRole('tab', { name: 'Event Planner' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Event Planner & Guide/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Everything to Consider' })).toBeInTheDocument();
    expect(screen.getByText(/Useful Planning Resources/i)).toBeInTheDocument();
  });

  it('respects initial URL hash deep links such as #sample-mixes, #equipment, and #event-planner', () => {
    window.location.hash = '#sample-mixes';
    const { unmount } = renderTabs();

    expect(screen.getByRole('tab', { name: 'Sample DJ Mixes' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Natural Selection Disco')).toBeInTheDocument();
    unmount();

    window.location.hash = '#equipment';
    const { unmount: unmountEquipment } = renderTabs();
    expect(screen.getByRole('tab', { name: 'Equipment' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Equipment & Capabilities/i)).toBeInTheDocument();
    unmountEquipment();

    window.location.hash = '#event-planner';
    renderTabs();
    expect(screen.getByRole('tab', { name: 'Event Planner' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/Event Planner & Guide/i)).toBeInTheDocument();
  });

  it('supports keyboard navigation with ArrowRight, ArrowLeft, Home, and End', () => {
    renderTabs();

    const galleryTab = screen.getByRole('tab', { name: 'Image Gallery' });
    const mixesTab = screen.getByRole('tab', { name: 'Sample DJ Mixes' });
    const equipmentTab = screen.getByRole('tab', { name: 'Equipment' });
    const plannerTab = screen.getByRole('tab', { name: 'Event Planner' });

    galleryTab.focus();

    fireEvent.keyDown(galleryTab, { key: 'ArrowRight' });
    expect(mixesTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(mixesTab);

    fireEvent.keyDown(mixesTab, { key: 'End' });
    expect(plannerTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(plannerTab);

    fireEvent.keyDown(plannerTab, { key: 'ArrowLeft' });
    expect(equipmentTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(equipmentTab);

    fireEvent.keyDown(equipmentTab, { key: 'Home' });
    expect(galleryTab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(galleryTab);
  });

  it('supports interactive event presets, checklist progress, copy/print, and resource tab links in Event Planner', async () => {
    window.print = vi.fn();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    window.location.hash = '#event-planner';
    renderTabs();

    // Switch event type preset from Wedding to Corporate & Gala
    fireEvent.click(screen.getByRole('button', { name: 'Corporate & Gala' }));
    expect(screen.getByText(/Corporate & Gala Planning Checklist/i)).toBeInTheDocument();
    expect(screen.getByText(/Sample Corporate & Gala Run-of-Show/i)).toBeInTheDocument();

    // Toggle a checklist item and verify counter updates
    const checkboxes = screen.getAllByRole('checkbox');
    expect(screen.getByText(`0 / ${checkboxes.length}`)).toBeInTheDocument();
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(`1 / ${checkboxes.length}`)).toBeInTheDocument();

    // Copy summary
    fireEvent.click(screen.getByRole('button', { name: /Copy Plan Summary/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0][0]).toContain('Corporate & Gala');

    // Print checklist
    fireEvent.click(screen.getByRole('button', { name: /Print \/ Save PDF/i }));
    expect(window.print).toHaveBeenCalledTimes(1);

    // Reset checklist
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText(`0 / ${checkboxes.length}`)).toBeInTheDocument();

    // Resource quick link switches to Sample DJ Mixes tab
    fireEvent.click(screen.getByRole('button', { name: /Preview Sample DJ Mixes/i }));
    expect(screen.getByRole('tab', { name: 'Sample DJ Mixes' })).toHaveAttribute('aria-selected', 'true');
  });
});
