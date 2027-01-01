import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import YelpReviewsGallery from '@/components/YelpReviewsGallery';
import { yelpReviews, YELP_PROFILE_URL } from '@/data/yelpReviews';

describe('YelpReviewsGallery', () => {
  it('renders the rating summary, Yelp link, and initial review', () => {
    render(<YelpReviewsGallery />);

    expect(screen.getByRole('heading', { name: /Natural Selection on Yelp/i })).toBeInTheDocument();
    expect(screen.getByText('5.0')).toBeInTheDocument();
    expect(screen.getByText(`(${yelpReviews.length} reviews)`)).toBeInTheDocument();
    expect(screen.getByText(`1 / ${yelpReviews.length}`)).toBeInTheDocument();

    const yelpLink = screen.getByRole('link', { name: /View on Yelp/i });
    expect(yelpLink).toHaveAttribute('href', YELP_PROFILE_URL);
    expect(yelpLink).toHaveAttribute('target', '_blank');

    const featured = screen.getByRole('article');
    expect(within(featured).getByRole('heading', { name: 'Kathleen L.' })).toBeInTheDocument();
    expect(within(featured).getByText(/exceeded our expectations/i)).toBeInTheDocument();
  });

  it('navigates between reviews using Next and Previous buttons', () => {
    render(<YelpReviewsGallery />);

    fireEvent.click(screen.getByRole('button', { name: 'Next review' }));
    expect(screen.getByText(`2 / ${yelpReviews.length}`)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Doug H.' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous review' }));
    expect(screen.getByText(`1 / ${yelpReviews.length}`)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Kathleen L.' })).toBeInTheDocument();

    // Wraps around from first to last
    fireEvent.click(screen.getByRole('button', { name: 'Previous review' }));
    expect(screen.getByText(`${yelpReviews.length} / ${yelpReviews.length}`)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ryan M.' })).toBeInTheDocument();
  });

  it('allows jumping directly to any review via the gallery selector', () => {
    render(<YelpReviewsGallery />);

    const shellyBtn = screen.getByRole('button', { name: 'Read review by Shelly K.' });
    fireEvent.click(shellyBtn);

    const featured = screen.getByRole('article');
    expect(within(featured).getByRole('heading', { name: 'Shelly K.' })).toBeInTheDocument();
    expect(within(featured).getByText('First to Review')).toBeInTheDocument();
    expect(within(featured).getByText(/destination wedding in Napa Valley/i)).toBeInTheDocument();
    expect(shellyBtn).toHaveAttribute('aria-current', 'true');
  });

  it('supports keyboard arrow navigation and touch swipe', () => {
    render(<YelpReviewsGallery />);
    const gallery = screen.getByRole('region', { name: 'Client Yelp Reviews Gallery' });

    fireEvent.keyDown(gallery, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Doug H.' })).toBeInTheDocument();

    fireEvent.keyDown(gallery, { key: 'ArrowLeft' });
    expect(screen.getByRole('heading', { name: 'Kathleen L.' })).toBeInTheDocument();

    const reviewCard = screen.getByRole('article');
    fireEvent.touchStart(reviewCard, { targetTouches: [{ clientX: 200 }] });
    fireEvent.touchMove(reviewCard, { targetTouches: [{ clientX: 100 }] });
    fireEvent.touchEnd(reviewCard);
    expect(screen.getByRole('heading', { name: 'Doug H.' })).toBeInTheDocument();
  });

  it('returns null when provided an empty reviews array', () => {
    const { container } = render(<YelpReviewsGallery reviews={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
