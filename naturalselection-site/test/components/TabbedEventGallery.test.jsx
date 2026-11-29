import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import TabbedEventGallery from '@/components/TabbedEventGallery';

const mockCategories = {
  weddings: {
    key: 'weddings',
    title: 'Weddings',
    icon: '💒',
    images: [
      {
        id: 'weddings-photo1.jpg',
        src: '/images/pages/dj-services/weddings/photo1.jpg',
        filename: 'photo1.jpg',
        title: 'Wedding Photo One',
        category: 'weddings',
      },
      {
        id: 'weddings-photo2.jpg',
        src: '/images/pages/dj-services/weddings/photo2.jpg',
        filename: 'photo2.jpg',
        title: 'Wedding Photo Two',
        category: 'weddings',
      },
    ],
  },
  nightclubs: {
    key: 'nightclubs',
    title: 'Nightclubs',
    icon: '🎵',
    images: [],
  },
};

describe('TabbedEventGallery component', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders category tabs without icons', () => {
    render(<TabbedEventGallery categories={mockCategories} />);

    const weddingsTab = screen.getByRole('tab', { name: 'Weddings' });
    const nightclubsTab = screen.getByRole('tab', { name: 'Nightclubs' });

    expect(weddingsTab).toBeInTheDocument();
    expect(nightclubsTab).toBeInTheDocument();
    expect(weddingsTab.textContent).toBe('Weddings');
    expect(nightclubsTab.textContent).toBe('Nightclubs');
    expect(screen.queryByText('💒')).not.toBeInTheDocument();
    expect(screen.queryByText('🎵')).not.toBeInTheDocument();
  });

  it('displays active slideshow image, counter, and thumbnails', () => {
    render(<TabbedEventGallery categories={mockCategories} />);

    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByText('Wedding Photo One')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /View Wedding Photo One/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Go to Wedding Photo One/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Go to Wedding Photo Two/i })).toBeInTheDocument();
  });

  it('supports manual slide navigation via buttons, thumbnails, keyboard, and touch swipe', () => {
    render(<TabbedEventGallery categories={mockCategories} />);

    // Next slide button
    fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(screen.getByText('Wedding Photo Two')).toBeInTheDocument();

    // Previous slide button
    fireEvent.click(screen.getByRole('button', { name: 'Previous slide' }));
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByText('Wedding Photo One')).toBeInTheDocument();

    // Thumbnail button
    fireEvent.click(screen.getByRole('button', { name: /Go to Wedding Photo Two/i }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(screen.getByText('Wedding Photo Two')).toBeInTheDocument();

    // Keyboard navigation on slideshow region
    const region = screen.getByRole('region', { name: /Weddings photo slideshow/i });
    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    // Touch swipe on slideshow viewport
    const viewBtn = screen.getByRole('button', { name: /View Wedding Photo One/i });
    const viewport = viewBtn.parentElement;
    fireEvent.touchStart(viewport, { targetTouches: [{ clientX: 200 }] });
    fireEvent.touchMove(viewport, { targetTouches: [{ clientX: 100 }] });
    fireEvent.touchEnd(viewport);
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
  });

  it('advances slides automatically and allows pausing and resuming autoplay', () => {
    render(<TabbedEventGallery categories={mockCategories} />);

    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause slideshow' })).toBeInTheDocument();

    // Advances automatically after 4500ms
    act(() => {
      vi.advanceTimersByTime(4500);
    });
    expect(screen.getByText('2 / 2')).toBeInTheDocument();
    expect(screen.getByText('Wedding Photo Two')).toBeInTheDocument();

    // Pause autoplay
    fireEvent.click(screen.getByRole('button', { name: 'Pause slideshow' }));
    expect(screen.getByRole('button', { name: 'Play slideshow' })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(9000);
    });
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    // Resume autoplay
    fireEvent.click(screen.getByRole('button', { name: 'Play slideshow' }));
    act(() => {
      vi.advanceTimersByTime(4500);
    });
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
  });

  it('switches tabs and displays empty state when category has no images', () => {
    render(<TabbedEventGallery categories={mockCategories} />);

    const nightclubTab = screen.getByRole('tab', { name: 'Nightclubs' });
    fireEvent.click(nightclubTab);

    expect(screen.getByText(/Nightclubs Gallery/i)).toBeInTheDocument();
    expect(screen.getByText(/Photos for this category are being prepared/i)).toBeInTheDocument();
    expect(screen.getByText(/Ready for images in: public\/images\/pages\/dj-services\/nightclubs/i)).toBeInTheDocument();
  });

  it('opens lightbox modal when slide is clicked and allows closing', () => {
    render(<TabbedEventGallery categories={mockCategories} />);

    const viewButton = screen.getByRole('button', { name: /View Wedding Photo One/i });
    fireEvent.click(viewButton);

    expect(screen.getByRole('dialog', { name: /Wedding Photo One/i })).toBeInTheDocument();
    expect(screen.getByText(/1 \/ 2 • Weddings/i)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Close lightbox'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('supports lightbox navigation via next, previous, and keyboard keys', () => {
    render(<TabbedEventGallery categories={mockCategories} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open fullscreen slideshow' }));
    expect(screen.getByRole('dialog', { name: /Wedding Photo One/i })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Next photo'));
    expect(screen.getByRole('dialog', { name: /Wedding Photo Two/i })).toBeInTheDocument();
    expect(screen.getByText(/2 \/ 2 • Weddings/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByRole('dialog', { name: /Wedding Photo One/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('dialog', { name: /Wedding Photo Two/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('supports touch swipe navigation in lightbox', () => {
    render(<TabbedEventGallery categories={mockCategories} />);

    fireEvent.click(screen.getByRole('button', { name: /View Wedding Photo One/i }));
    const dialog = screen.getByRole('dialog');

    fireEvent.touchStart(dialog, { targetTouches: [{ clientX: 200 }] });
    fireEvent.touchMove(dialog, { targetTouches: [{ clientX: 100 }] });
    fireEvent.touchEnd(dialog);

    expect(screen.getByRole('dialog', { name: /Wedding Photo Two/i })).toBeInTheDocument();

    fireEvent.touchStart(dialog, { targetTouches: [{ clientX: 100 }] });
    fireEvent.touchMove(dialog, { targetTouches: [{ clientX: 200 }] });
    fireEvent.touchEnd(dialog);

    expect(screen.getByRole('dialog', { name: /Wedding Photo One/i })).toBeInTheDocument();
  });
});
