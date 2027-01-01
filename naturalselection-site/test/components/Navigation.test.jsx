import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import Navigation from '@/components/Navigation';
import { ThemeProvider } from '@/components/ThemeProvider';
import { AudioProvider } from '@/context/AudioContext';
import { mockPathname } from '../../test/setup';

describe('Navigation component', () => {
  beforeEach(() => {
    mockPathname.mockReturnValue('/');
  });

  it('renders parent brand logo when on root path', () => {
    mockPathname.mockReturnValue('/');

    render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    const logo = screen.getByAltText('Natural Selection');
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveAttribute('src', '/images/ns-white.png');
  });

  it('renders music logo when on /music or /publishing path', () => {
    mockPathname.mockReturnValue('/music');

    render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    const logo = screen.getByAltText('Natural Selection Music');
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveAttribute('src', '/images/ns-music_header_white.png');
  });

  it('renders DJ services logo when on /dj-services path', () => {
    mockPathname.mockReturnValue('/dj-services');

    render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    const logo = screen.getByAltText('Natural Selection Deejaying');
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveAttribute('src', '/images/ns-deejaying_header_white.png');
  });

  it('renders DJ services logo when on /dj-tools paths', () => {
    ['/dj-tools', '/dj-tools/dig-this', '/dj-tools/bpm-counter', '/dj-tools/find-on-bandcamp', '/dj-tools/playlist-to-crate'].forEach((route) => {
      mockPathname.mockReturnValue(route);

      const { unmount } = render(
        <ThemeProvider>
          <AudioProvider>
            <Navigation />
          </AudioProvider>
        </ThemeProvider>
      );

      const logo = screen.getByAltText('Natural Selection Deejaying');
      expect(logo).toBeInTheDocument();
      expect(logo).toHaveAttribute('src', '/images/ns-deejaying_header_white.png');
      unmount();
    });
  });

  it('renders mastering logo when on /mastering path', () => {
    mockPathname.mockReturnValue('/mastering');

    render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    const logo = screen.getByAltText('Natural Selection Mastering');
    expect(logo).toBeInTheDocument();
    expect(logo).toHaveAttribute('src', '/images/ns-mastering_header_white.png');
  });

  it('renders desktop navigation links', () => {
    render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    expect(screen.getAllByText('Home').length).toBeGreaterThan(0);
    expect(screen.getAllByText('About').length).toBeGreaterThan(0);
    expect(screen.getAllByText('DJ Services').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mastering').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Contact').length).toBeGreaterThan(0);

    const desktopItems = Array.from(
      document.querySelectorAll('.hidden.md\\:flex .flex.items-baseline > a, .hidden.md\\:flex .flex.items-baseline > div.relative > a, .hidden.md\\:flex .flex.items-baseline > div.relative > button')
    ).map((el) => el.textContent.trim());
    expect(desktopItems).toEqual([
      'Home',
      'DJ Services',
      'DJ Tools',
      'Mastering',
      'Music',
      'Acoustics',
      'About',
      'Contact',
    ]);
  });

  it('toggles mobile drawer navigation and renders links', () => {
    render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    // Hamburger button
    const toggleBtn = screen.getByText('Open main menu').closest('button');
    expect(toggleBtn).toBeInTheDocument();

    act(() => {
      toggleBtn.click();
    });

    // Mobile drawer should be rendered and visible
    const mobileLinks = screen.getAllByText('Clayton the Chemist');
    expect(mobileLinks.length).toBeGreaterThan(0);

    // Mobile music section header
    expect(screen.getByText('Music Sections')).toBeInTheDocument();

    // Clicking a mobile music item closes menu
    const publishingLink = screen.getByText('Music Publishing');
    act(() => {
      publishingLink.click();
    });

    // Re-open and click regular link
    act(() => {
      toggleBtn.click();
    });
    const contactLinks = screen.getAllByText('Contact');
    act(() => {
      contactLinks[contactLinks.length - 1].click();
    });
  });

  it('opens and closes the desktop music dropdown on mouse enter and leave', () => {
    const { container } = render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    const musicBtn = screen.getByRole('button', { name: 'Music' });
    expect(musicBtn).toBeInTheDocument();

    const dropdownContainer = musicBtn.closest('.relative');
    expect(dropdownContainer).not.toBeNull();

    // Mouse enter opens dropdown
    fireEvent.mouseEnter(dropdownContainer);
    expect(screen.getAllByText('Music Player').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Clayton & Fulcrum' })).toHaveAttribute(
      'href',
      '/clayton-and-fulcrum'
    );
    expect(screen.getAllByText('Music Publishing').length).toBeGreaterThan(0);

    // Mouse leave closes dropdown
    fireEvent.mouseLeave(dropdownContainer);
  });

  it('renders clickable Acoustics link and opens Acoustics dropdown on hover', () => {
    render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    const acousticsLink = screen.getByRole('link', { name: 'Acoustics' });
    expect(acousticsLink).toBeInTheDocument();
    expect(acousticsLink).toHaveAttribute('href', '/acoustics');

    const dropdownContainer = acousticsLink.closest('.relative');
    expect(dropdownContainer).not.toBeNull();

    fireEvent.mouseEnter(dropdownContainer);
    expect(screen.getByRole('link', { name: 'Acoustics Overview' })).toHaveAttribute('href', '/acoustics');
    expect(screen.getByRole('link', { name: 'Apartment Room Study' })).toHaveAttribute(
      'href',
      '/acoustics/apartment-monitor-placement'
    );
    expect(screen.getByRole('link', { name: 'Subwoofer Design Study' })).toHaveAttribute(
      'href',
      '/acoustics/subwoofer-design-study'
    );

    fireEvent.mouseLeave(dropdownContainer);
    expect(screen.queryByRole('link', { name: 'Acoustics Overview' })).not.toBeInTheDocument();
  });

  it('pins Music dropdown on click (even after hover), toggles closed, and dismisses on outside click or Escape', () => {
    render(
      <div>
        <ThemeProvider>
          <AudioProvider>
            <Navigation />
          </AudioProvider>
        </ThemeProvider>
        <div data-testid="outside">Outside</div>
      </div>
    );

    const musicBtn = screen.getByRole('button', { name: 'Music' });
    const dropdownContainer = musicBtn.closest('.relative');
    expect(musicBtn).toHaveAttribute('aria-expanded', 'false');

    // Simulate desktop hover immediately followed by click — menu should stay pinned open
    fireEvent.mouseEnter(dropdownContainer);
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.mouseLeave(dropdownContainer);
    expect(screen.getByRole('link', { name: 'Music Player' })).toBeInTheDocument();

    // Clicking outside closes it
    fireEvent.mouseDown(screen.getByTestId('outside'));
    expect(musicBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Music Player' })).not.toBeInTheDocument();

    // Clicking Music opens it, Escape closes it
    fireEvent.click(musicBtn);
    expect(screen.getByRole('link', { name: 'Music Player' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('link', { name: 'Music Player' })).not.toBeInTheDocument();

    // ArrowDown opens Acoustics dropdown
    const acousticsLink = screen.getByRole('link', { name: 'Acoustics' });
    fireEvent.keyDown(acousticsLink, { key: 'ArrowDown' });
    expect(acousticsLink).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Acoustics Overview' })).toBeInTheDocument();

    // Clicking Music closes Acoustics and opens Music
    fireEvent.click(musicBtn);
    expect(acousticsLink).toHaveAttribute('aria-expanded', 'false');
    expect(musicBtn).toHaveAttribute('aria-expanded', 'true');

    // Clicking Music again closes it
    fireEvent.click(musicBtn);
    expect(musicBtn).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders Acoustics section links inside mobile drawer', () => {
    render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    const toggleBtn = screen.getByText('Open main menu').closest('button');
    act(() => {
      toggleBtn.click();
    });

    expect(screen.getByRole('link', { name: 'Acoustics Overview' })).toHaveAttribute('href', '/acoustics');
    expect(screen.getByRole('link', { name: 'Apartment Room Study' })).toHaveAttribute(
      'href',
      '/acoustics/apartment-monitor-placement'
    );
    expect(screen.getByRole('link', { name: 'Subwoofer Design Study' })).toHaveAttribute(
      'href',
      '/acoustics/subwoofer-design-study'
    );
  });

  it('renders clickable DJ Tools link, opens DJ Tools dropdown on hover, and shows mobile links', () => {
    render(
      <ThemeProvider>
        <AudioProvider>
          <Navigation />
        </AudioProvider>
      </ThemeProvider>
    );

    const djToolsLink = screen.getByRole('link', { name: 'DJ Tools' });
    expect(djToolsLink).toHaveAttribute('href', '/dj-tools');

    const dropdownContainer = djToolsLink.closest('.relative');
    fireEvent.mouseEnter(dropdownContainer);
    expect(screen.queryByRole('link', { name: 'DJ Tools Overview' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dig This' })).toHaveAttribute(
      'href',
      '/dj-tools/dig-this'
    );
    expect(screen.getByRole('link', { name: 'BPM Counter' })).toHaveAttribute(
      'href',
      '/dj-tools/bpm-counter'
    );
    expect(screen.getByRole('link', { name: 'Find on Bandcamp' })).toHaveAttribute(
      'href',
      '/dj-tools/find-on-bandcamp'
    );

    fireEvent.mouseLeave(dropdownContainer);
    expect(screen.queryByRole('link', { name: 'Dig This' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'BPM Counter' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Find on Bandcamp' })).not.toBeInTheDocument();

    const toggleBtn = screen.getByText('Open main menu').closest('button');
    act(() => {
      toggleBtn.click();
    });
    expect(screen.getByRole('link', { name: 'Dig This' })).toHaveAttribute(
      'href',
      '/dj-tools/dig-this'
    );
    expect(screen.getByRole('link', { name: 'BPM Counter' })).toHaveAttribute(
      'href',
      '/dj-tools/bpm-counter'
    );
    expect(screen.getByRole('link', { name: 'Find on Bandcamp' })).toHaveAttribute(
      'href',
      '/dj-tools/find-on-bandcamp'
    );
  });
});
