import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import fs from 'fs';
import { render, screen, fireEvent } from '@testing-library/react';
import Home from '@/app/page';
import About from '@/app/about/page';
import ClaytonTheChemist from '@/app/clayton-the-chemist/page';
import ClaytonAndFulcrum from '@/app/clayton-and-fulcrum/page';
import Contact from '@/app/contact/page';
import DJServices from '@/app/dj-services/page';
import Mastering from '@/app/mastering/page';
import Music from '@/app/music/page';
import MusicPlayerPage from '@/app/music-player/page';
import Publishing from '@/app/publishing/page';
import RootLayout from '@/app/layout';
import { AudioProvider } from '@/context/AudioContext';
import { ThemeProvider } from '@/components/ThemeProvider';

describe('App Router Pages and Layout', () => {
  describe('RootLayout', () => {
    it('renders RootLayout wrapping children in Providers', () => {
      const tree = RootLayout({
        children: <div data-testid="layout-child">Child Content</div>,
      });
      expect(tree.type).toBe('html');
      expect(tree.props.lang).toBe('en');
      const [headEl, bodyEl] = tree.props.children;
      expect(headEl.type).toBe('head');
      expect(bodyEl.type).toBe('body');
      render(bodyEl.props.children);
      expect(screen.getByTestId('layout-child')).toBeInTheDocument();
    });
  });

  describe('Home Page', () => {
    it('renders hero mark, title, and brand structure cards', () => {
      render(
        <AudioProvider>
          <Home />
        </AudioProvider>
      );
      expect(
        screen.getByText(/Bridging the art of music and the science of sound/i)
      ).toBeInTheDocument();
      expect(screen.getAllByAltText('Natural Selection').length).toBeGreaterThan(0);
      expect(screen.getAllByAltText('Natural Selection Music').length).toBeGreaterThan(0);
      expect(screen.getAllByAltText('Natural Selection Mastering').length).toBeGreaterThan(0);
      expect(screen.getAllByAltText('Natural Selection Deejaying').length).toBeGreaterThan(0);
      expect(screen.getByRole('link', { name: /Get Your Quote/i })).toHaveAttribute('href', '/contact');
    });
  });

  describe('About Page (Server Component)', () => {
    it('resolves markdown content and renders about narrative', async () => {
      const PageJSX = await About();
      render(PageJSX);
      expect(screen.getByText(/With 28 years of industry experience, Dave Clayton is a renaissance man/i)).toBeInTheDocument();
      expect(screen.getByText(/Natural Selection was created in October 2003/i)).toBeInTheDocument();
      expect(screen.getByAltText(/Natural Selection Mural by Bret Seyfert/i)).toBeInTheDocument();
      expect(screen.queryByAltText('muralleveled')).not.toBeInTheDocument();
    });

    it('renders ExistingAboutContent fallback when markdown content is missing', async () => {
      const existsSpy = vi.spyOn(fs, 'existsSync').mockReturnValue(false);
      const FallbackJSX = await About();
      render(FallbackJSX);

      expect(screen.getByAltText(/Natural Selection Mural by Bret Seyfert/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Dave Clayton/i).length).toBeGreaterThan(0);
      existsSpy.mockRestore();
    });
  });

  describe('Clayton The Chemist Page', () => {
    it('renders artist header and section tabs', () => {
      render(
        <ThemeProvider>
          <AudioProvider>
            <ClaytonTheChemist />
          </AudioProvider>
        </ThemeProvider>
      );
      expect(screen.getAllByText(/Clayton the Chemist/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/The Chemist's Philosophy/i)).toBeInTheDocument();
      expect(screen.getByAltText(/Seattle skyline and Space Needle/i)).toBeInTheDocument();
    });
  });

  describe('Clayton & Fulcrum Page', () => {
    it('renders artist header, S3 mixes, and section tabs', () => {
      render(
        <ThemeProvider>
          <AudioProvider>
            <ClaytonAndFulcrum />
          </AudioProvider>
        </ThemeProvider>
      );
      expect(screen.getAllByText(/Clayton & Fulcrum/i).length).toBeGreaterThan(0);
      expect(screen.getByText('Natural Selection - Episode 1 Side A')).toBeInTheDocument();
      expect(screen.getByText('Natural Selection - Episode 1 Side B')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Releases' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Photos' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Profile & Press' })).toBeInTheDocument();
    });
  });

  describe('Contact Page', () => {
    it('renders contact options and booking pathways', () => {
      render(<Contact />);
      expect(screen.getByText(/Contact Natural Selection/i)).toBeInTheDocument();
      expect(screen.getByText(/Send Us a Message/i)).toBeInTheDocument();
      expect(screen.getByAltText(/Natural Selection DJ looking out over ballroom and Puget Sound/i)).toBeInTheDocument();
    });
  });

  describe('DJ Services Page', () => {
    it('renders tabbed layout with Image Gallery, Sample DJ Mixes, and Equipment tabs', () => {
      window.location.hash = '';
      render(
        <AudioProvider>
          <DJServices />
        </AudioProvider>
      );
      expect(screen.queryByRole('heading', { name: /Professional DJ Services/i })).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: /Natural Selection on Yelp/i })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /View on Yelp/i })).toHaveAttribute(
        'href',
        'https://www.yelp.com/biz/natural-selection-seattle'
      );

      // Default tab is Image Gallery
      expect(screen.getByRole('tab', { name: 'Image Gallery' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tab', { name: 'Sample DJ Mixes' })).toHaveAttribute('aria-selected', 'false');
      expect(screen.getByRole('tab', { name: 'Equipment' })).toHaveAttribute('aria-selected', 'false');
      expect(screen.getByRole('tab', { name: 'Event Planner' })).toHaveAttribute('aria-selected', 'false');

      // Switch to Sample DJ Mixes tab
      fireEvent.click(screen.getByRole('tab', { name: 'Sample DJ Mixes' }));
      expect(screen.getByText('Natural Selection Disco')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Top 40' })).toBeInTheDocument();

      // Switch to Equipment tab
      fireEvent.click(screen.getByRole('tab', { name: 'Equipment' }));
      expect(screen.getByText(/Equipment & Capabilities/i)).toBeInTheDocument();
      expect(screen.getByText(/Audio Systems/i)).toBeInTheDocument();
      expect(screen.getByText(/Lighting Systems/i)).toBeInTheDocument();

      // Switch to Event Planner tab
      fireEvent.click(screen.getByRole('tab', { name: 'Event Planner' }));
      expect(screen.getByText(/Event Planner & Guide/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Everything to Consider' })).toBeInTheDocument();
    });
  });

  describe('Mastering Page', () => {
    it('renders mastering rates, gear list, and submission guidelines', () => {
      render(<Mastering />);
      expect(screen.getByText(/Professional Audio Mastering Services/i)).toBeInTheDocument();
      expect(screen.getByText(/Current Mastering Chain/i)).toBeInTheDocument();
      expect(screen.getByAltText(/Natural Selection audio mastering studio/i)).toBeInTheDocument();
    });
  });

  describe('Music Label Page', () => {
    it('renders music releases and label catalog with DSP links', () => {
      render(
        <AudioProvider>
          <Music />
        </AudioProvider>
      );
      expect(screen.getByText(/The Soul Purpose/i)).toBeInTheDocument();
      expect(screen.getByText(/Songs From The Soul City/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Amazon Music/i).length).toBeGreaterThanOrEqual(2);
      expect(screen.getByText(/Music for your soul/i)).toBeInTheDocument();
      expect(screen.getByAltText(/Puget Sound shoreline and sunlit clouds/i)).toBeInTheDocument();
    });
  });

  describe('Aggregated Music Player Page', () => {
    it('renders unified music player page', () => {
      render(
        <AudioProvider>
          <MusicPlayerPage />
        </AudioProvider>
      );
      expect(screen.getAllByRole('heading', { name: 'Natural Selection Music Player' }).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Start Listening/i)).toBeInTheDocument();
    });
  });

  describe('Publishing Page', () => {
    it('renders sync licensing, interactive catalog, featured film & media posters, and publishing contact info', () => {
      render(
        <AudioProvider>
          <Publishing />
        </AudioProvider>
      );
      expect(screen.getByText(/Music Publishing & Licensing/i)).toBeInTheDocument();
      expect(screen.getByText(/Licensing Catalog/i)).toBeInTheDocument();
      expect(screen.getByText(/Featured in Film & Media/i)).toBeInTheDocument();
      expect(screen.getByText('Kind of a Blur')).toBeInTheDocument();
      expect(screen.getByText(/All You Give/i)).toBeInTheDocument();
      expect(screen.getByText('ONE: A Lucid Experience')).toBeInTheDocument();
      expect(screen.getByText(/Soul Fan/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Start Licensing Process/i })).toHaveAttribute(
        'href',
        '/contact'
      );
      expect(screen.queryByText(/215-920-3151/)).not.toBeInTheDocument();
      expect(screen.getAllByRole('link', { name: /Generate a licensing request email/i })).toHaveLength(10);
      expect(screen.getAllByRole('button', { name: /^Listen to /i })).toHaveLength(10);
      expect(screen.getAllByRole('link', { name: /^Download /i })).toHaveLength(10);
      expect(screen.getByAltText(/Mount Rainier framed by cherry blossoms over the water/i)).toBeInTheDocument();
    });
  });
});
