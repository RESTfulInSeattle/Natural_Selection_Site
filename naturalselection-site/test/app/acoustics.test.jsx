import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Home from '@/app/page';
import Acoustics from '@/app/acoustics/page';
import ApartmentMonitorPlacementPage from '@/app/acoustics/apartment-monitor-placement/page';
import SubwooferDesignStudyPage from '@/app/acoustics/subwoofer-design-study/page';
import StudyImageGallery from '@/components/StudyImageGallery';
import { AudioProvider } from '@/context/AudioContext';

describe('Acoustics Section & Studies', () => {
  it('links Home page Acoustics card to /acoustics', () => {
    render(
      <AudioProvider>
        <Home />
      </AudioProvider>
    );

    const acousticsHeading = screen.getByRole('heading', { name: 'Acoustics' });
    const cardLink = acousticsHeading.closest('a');
    expect(cardLink).toHaveAttribute('href', '/acoustics');
  });

  it('renders Acoustics landing page with services overview and both case study links', () => {
    render(<Acoustics />);

    expect(
      screen.getByRole('heading', { name: /Acoustics & Sound System Engineering/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Room Acoustics' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Speaker Design' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Event Sound' })).toBeInTheDocument();

    const apartmentLink = screen
      .getByRole('heading', { name: /Apartment Room Sound Treatment/i })
      .closest('a');
    expect(apartmentLink).toHaveAttribute('href', '/acoustics/apartment-monitor-placement');

    const subLink = screen
      .getByRole('heading', { name: /NSC15 Subwoofer Design & Build Study/i })
      .closest('a');
    expect(subLink).toHaveAttribute('href', '/acoustics/subwoofer-design-study');
  });

  it('renders Apartment Monitor Placement study with key details and references', () => {
    render(<ApartmentMonitorPlacementPage />);

    expect(
      screen.getByRole('heading', {
        name: /Monitor placement and acoustical treatment of a room/i,
      })
    ).toBeInTheDocument();
    expect(screen.getByText(/Wes Lachot/i)).toBeInTheDocument();
    expect(screen.getByText(/The Natural Selection Lab, foam is being slowly phased out/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /All Acoustics Studies/i })).toHaveAttribute('href', '/acoustics');
    expect(screen.getByRole('link', { name: /Next Study: NSC15 Subwoofer Design/i })).toHaveAttribute(
      'href',
      '/acoustics/subwoofer-design-study'
    );
  });

  it('renders NSC15 Subwoofer Design study with specs, WinISD details, and build steps', () => {
    render(<SubwooferDesignStudyPage />);

    expect(
      screen.getByRole('heading', { name: /NSC15 Subwoofer Design and Build Study/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/2,000 Watts RMS/i)).toBeInTheDocument();
    expect(screen.getAllByText(/3.16 ft³/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Get Down Sound/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /All Acoustics Studies/i })).toHaveAttribute('href', '/acoustics');
    expect(
      screen.getByRole('link', { name: /Previous Study: Apartment Room Treatment/i })
    ).toHaveAttribute('href', '/acoustics/apartment-monitor-placement');
  });

  it('opens and navigates StudyImageGallery lightbox on click and keyboard events', () => {
    render(
      <StudyImageGallery
        columns={2}
        images={[
          { src: '/img-1.jpg', alt: 'First Diagram', caption: 'Caption One' },
          { src: '/img-2.jpg', alt: 'Second Photo', caption: 'Caption Two' },
        ]}
      />
    );

    const openBtn = screen.getByRole('button', { name: 'Enlarge Caption One' });
    fireEvent.click(openBtn);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByText('2 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous image' }));
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close lightbox' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(openBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
