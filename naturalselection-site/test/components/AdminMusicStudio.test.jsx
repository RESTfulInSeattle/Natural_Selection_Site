import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import MusicAdminPage from '@/app/musicadmin/page';
import { AudioProvider } from '@/context/AudioContext';
import { mockNotFound, mockRequestHeaders } from '../../test/setup';

describe('AdminMusicStudio & /musicadmin page', () => {
  let originalXhr;

  beforeEach(() => {
    originalXhr = globalThis.XMLHttpRequest;
    class MockXHR {
      constructor() {
        this.upload = {};
        this.headers = {};
        this.status = 200;
      }
      open(method, url) {
        this.method = method;
        this.url = url;
      }
      setRequestHeader(k, v) {
        this.headers[k] = v;
      }
      send() {
        if (this.upload.onprogress) {
          this.upload.onprogress({ lengthComputable: true, loaded: 50, total: 100 });
        }
        this.status = 200;
        if (this.onload) this.onload();
      }
    }
    globalThis.XMLHttpRequest = MockXHR;
  });

  afterEach(() => {
    globalThis.XMLHttpRequest = originalXhr;
    vi.restoreAllMocks();
  });

  it('returns 404 notFound() when /musicadmin is visited on non-music sister domains', async () => {
    mockRequestHeaders.set('host', 'claytonthechemist.com');
    await expect(MusicAdminPage()).rejects.toThrow('NEXT_NOT_FOUND');
    expect(mockNotFound).toHaveBeenCalledTimes(1);
  });

  it('renders login page when unauthenticated, handles sign-in, displays listening stats, and uploads MP3 + JPG to S3', async () => {
    let isAuthed = false;
    const customTracks = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const urlStr = String(url);
      const method = (init.method || 'GET').toUpperCase();

      if (urlStr.includes('/api/musicadmin/auth')) {
        if (method === 'GET') {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              authenticated: isAuthed,
              username: isAuthed ? 'dave' : null,
              authConfigured: true,
              ...(isAuthed
                ? {
                    s3Configured: true,
                    primaryBucket: 'natural-selection-media',
                    allowedBuckets: [
                      'natural-selection-media',
                      'clayton-and-fulcrum-dj-mixes',
                    ],
                  }
                : {}),
            }),
          };
        }
        if (method === 'POST') {
          const body = JSON.parse(init.body);
          if (body.username === 'dave' && body.password === 'secret-password-123') {
            isAuthed = true;
            return {
              ok: true,
              status: 200,
              json: async () => ({
                authenticated: true,
                username: 'dave',
                s3Configured: true,
                primaryBucket: 'natural-selection-media',
                allowedBuckets: ['natural-selection-media', 'clayton-and-fulcrum-dj-mixes'],
              }),
            };
          }
          return {
            ok: false,
            status: 401,
            json: async () => ({ error: 'Invalid credentials' }),
          };
        }
        if (method === 'DELETE') {
          isAuthed = false;
          return { ok: true, status: 200, json: async () => ({ authenticated: false }) };
        }
      }

      if (urlStr.includes('/api/musicadmin/stats')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            summary: {
              activeListeners: 3,
              totalPlays: 142,
              playsLast7Days: 38,
              totalDownloads: 19,
              totalListeningSeconds: 7320,
              totalCatalogTracks: 52 + customTracks.length,
              customUploadedTracks: customTracks.length,
              statsStorage: 's3',
              catalogStorage: 's3',
            },
            dailySeries: [
              { date: '2026-12-23', plays: 12 },
              { date: '2026-12-24', plays: 26 },
            ],
            sectionBreakdown: [
              {
                section: 'clayton-mixes',
                label: 'Clayton Mixes',
                plays: 100,
                downloads: 12,
                listeningSeconds: 5400,
                trackCount: 8,
              },
            ],
            tracks: [
              {
                id: 'just-do-you',
                title: 'Just Do You',
                artistName: 'Deep and Funky House',
                genre: 'House',
                sourceSection: 'clayton-mixes',
                sourceLabel: 'Clayton Mixes',
                isCustomUpload: false,
                plays: 88,
                downloads: 10,
                listeningSeconds: 4200,
                activeNow: 2,
                lastPlayedAt: '2026-12-24T10:00:00.000Z',
              },
              ...customTracks.map((t) => ({
                id: t.id,
                title: t.mixTitle,
                artistName: t.artistName,
                genre: t.genre,
                sourceSection: t.sourceSection,
                sourceLabel: 'Clayton Mixes',
                isCustomUpload: true,
                plays: 0,
                downloads: 0,
                listeningSeconds: 0,
                activeNow: 0,
                lastPlayedAt: null,
              })),
            ],
            recentEvents: [],
            djTools: {
              totalInteractions: 27,
              last7DaysInteractions: 14,
              dailySeries: [
                { date: '2026-12-23', count: 5 },
                { date: '2026-12-24', count: 9 },
              ],
              tools: [
                {
                  id: 'dig-this',
                  name: 'Dig This',
                  description: 'Crate discovery, artist catalogs, labels & store links',
                  href: '/dj-tools/dig-this',
                  totalUses: 15,
                  lastUsedAt: '2026-12-24T09:00:00.000Z',
                  metrics: [
                    { key: 'search', label: 'Crate Searches', count: 10 },
                    { key: 'dig', label: 'Deep Digs', count: 5 },
                  ],
                },
                {
                  id: 'bpm-counter',
                  name: 'BPM Counter',
                  description: 'Tap tempo, pitch % calculator & crate scratchpad',
                  href: '/dj-tools/bpm-counter',
                  totalUses: 12,
                  lastUsedAt: '2026-12-24T11:00:00.000Z',
                  metrics: [
                    { key: 'tap-session', label: 'Tap Sessions', count: 8 },
                    { key: 'log-bpm', label: 'Crate Logs', count: 3 },
                    { key: 'copy-bpm', label: 'BPM Copies', count: 1 },
                  ],
                },
              ],
              recentEvents: [
                {
                  toolId: 'dig-this',
                  action: 'search',
                  label: 'Inner City – Good Life',
                  timestamp: '2026-12-24T09:00:00.000Z',
                },
              ],
            },
          }),
        };
      }

      if (urlStr.includes('/api/musicadmin/upload-url')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            bucket: 'natural-selection-media',
            region: 'us-west-2',
            mp3: {
              uploadUrl: 'https://s3.example.com/put-mp3',
              publicUrl: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/new/audio.mp3',
              key: 'new/audio.mp3',
              headers: { 'Content-Type': 'audio/mpeg' },
            },
            artwork: {
              uploadUrl: 'https://s3.example.com/put-jpg',
              publicUrl: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/new/artwork.jpg',
              key: 'new/artwork.jpg',
              headers: { 'Content-Type': 'image/jpeg' },
            },
          }),
        };
      }

      if (urlStr.includes('/api/musicadmin/tracks')) {
        if (method === 'GET') {
          return {
            ok: true,
            status: 200,
            json: async () => ({ tracks: [...customTracks] }),
          };
        }
        if (method === 'POST') {
          const body = JSON.parse(init.body);
          const id =
            body.id ||
            (body.mediaKind === 'video'
              ? 'videos-rooftop-live-hd-video'
              : 'clayton-mixes-new-holiday-mix');
          const created = {
            id,
            ...body,
            sourceLabel: body.mediaKind === 'video' ? 'HD Videos' : 'Clayton Mixes',
          };
          const existingIdx = customTracks.findIndex((t) => t.id === id);
          if (existingIdx >= 0) {
            customTracks[existingIdx] = created;
          } else {
            customTracks.push(created);
          }
          return {
            ok: true,
            status: 201,
            json: async () => ({ track: created, tracks: [...customTracks] }),
          };
        }
        if (method === 'DELETE') {
          const parsedUrl = new URL(urlStr, 'http://localhost:3000');
          const idToDel = parsedUrl.searchParams.get('id');
          const idx = customTracks.findIndex((t) => t.id === idToDel);
          if (idx >= 0) customTracks.splice(idx, 1);
          return {
            ok: true,
            status: 200,
            json: async () => ({ tracks: [...customTracks] }),
          };
        }
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({ tracks: customTracks, activeListeners: 0, plays: {} }),
      };
    });

    const PageJSX = await MusicAdminPage();
    render(<AudioProvider>{PageJSX}</AudioProvider>);

    await waitFor(() => {
      expect(screen.getByText(/Music Uploader & Listening Stats/i)).toBeInTheDocument();
    });

    // Try wrong password first
    fireEvent.change(screen.getByLabelText(/Admin Username/i), {
      target: { value: 'dave' },
    });
    fireEvent.change(screen.getByLabelText(/Admin Password/i), {
      target: { value: 'wrong' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Music Studio/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid credentials');
    });

    // Sign in with valid username & 12+ char password
    fireEvent.change(screen.getByLabelText(/Admin Password/i), {
      target: { value: 'secret-password-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Music Studio/i }));

    // Dashboard loads — test section filter, search filter, DJ Tools usage, and manual refresh
    await waitFor(() => {
      expect(screen.getByText('Natural Selection Music Studio')).toBeInTheDocument();
      expect(screen.getByText('142')).toBeInTheDocument();
      expect(screen.getByText('Just Do You')).toBeInTheDocument();
      expect(screen.getByText('DJ Tools Usage')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Dig This' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'BPM Counter' })).toBeInTheDocument();
      expect(screen.getByText('Inner City – Good Life')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Filter analytics by section'), {
      target: { value: 'clayton-mixes' },
    });
    fireEvent.change(screen.getByPlaceholderText('Search tracks...'), {
      target: { value: 'Just' },
    });
    expect(screen.getByText('Just Do You')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Refresh/i }));

    // Switch to Upload tab and test missing-file validation branches
    fireEvent.click(screen.getByRole('button', { name: /\+ Upload New Audio \/ Video/i }));

    fireEvent.change(screen.getByLabelText(/Target Site \/ Player Section/i), {
      target: { value: 'clayton-and-fulcrum-mixes' },
    });
    expect(screen.getByRole('option', { name: 'Episode 1' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Episode 4' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Target Site \/ Player Section/i), {
      target: { value: 'clayton-mixes' },
    });
    expect(screen.getByRole('option', { name: 'House' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Drum & Bass' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Funk & Soul' })).toBeInTheDocument();

    // Select "+ Add New Genre..." and enter a custom genre
    fireEvent.change(screen.getByLabelText(/Genre \/ Tab/i), {
      target: { value: '__ADD_NEW_GENRE__' },
    });
    fireEvent.change(screen.getByLabelText('New genre name'), {
      target: { value: 'Nu-Jazz & Broken Beat' },
    });

    fireEvent.change(screen.getByLabelText(/Track or Mix Title/i), {
      target: { value: 'New Holiday Mix' },
    });

    // Submit without MP3 -> validation error
    fireEvent.submit(screen.getByLabelText(/Track or Mix Title/i).closest('form'));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Please select an MP3 audio file');
    });

    const mp3File = new File(['mp3bytes'], 'holiday.mp3', { type: 'audio/mpeg' });
    fireEvent.change(screen.getByLabelText(/1\. Audio File \(MP3\)/i), {
      target: { files: [mp3File] },
    });

    // Submit without JPG -> validation error
    fireEvent.submit(screen.getByLabelText(/Track or Mix Title/i).closest('form'));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Please select a JPG');
    });

    fireEvent.change(screen.getByLabelText(/Track #/i), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText(/Release Year/i), { target: { value: '2026' } });
    fireEvent.change(screen.getByLabelText(/Description \/ Mix Notes/i), {
      target: { value: 'Fresh deep house holiday groove.' },
    });

    const jpgFile = new File(['jpgbytes'], 'holiday.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText(/2\. Cover Artwork \(JPG\)/i), {
      target: { files: [jpgFile] },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Upload to S3 & Publish to Player/i }));
    });

    await waitFor(() => {
      expect(screen.getByText(/Published to S3 & Media Platform!/i)).toBeInTheDocument();
    });

    // Test Play Now button on the newly uploaded track banner
    fireEvent.click(screen.getByRole('button', { name: /Test Play Now/i }));

    // Also upload an HD video entry via the `videos` section
    fireEvent.change(screen.getByLabelText(/Target Site \/ Player Section/i), {
      target: { value: 'videos' },
    });
    expect(screen.getByRole('option', { name: 'Live Video Set' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Track or Mix Title/i), {
      target: { value: 'Rooftop Live HD Video' },
    });
    fireEvent.submit(screen.getByLabelText(/Track or Mix Title/i).closest('form'));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Please select an MP4, WebM, or MOV video file');
    });

    const mp4File = new File(['mp4bytes'], 'rooftop.mp4', { type: 'video/mp4' });
    fireEvent.change(screen.getByLabelText(/1\. Video File/i), {
      target: { files: [mp4File] },
    });
    const posterFile = new File(['posterbytes'], 'poster.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText(/2\. Video Poster Thumbnail/i), {
      target: { files: [posterFile] },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Upload to S3 & Publish to Player/i }));
    });
    await waitFor(() => {
      expect(screen.getByRole('link', { name: /Open Video Player/i })).toBeInTheDocument();
    });

    // Edit & Manage Catalog tab displays all 54 items (52 built-in + 1 uploaded audio + 1 uploaded video)
    fireEvent.click(screen.getByRole('button', { name: /Edit & Manage Catalog/i }));
    expect(screen.getByText('New Holiday Mix')).toBeInTheDocument();
    expect(screen.getByText('Rooftop Live HD Video')).toBeInTheDocument();
    expect(screen.getByText('Just Do You')).toBeInTheDocument();

    // Filter to find built-in mix "Just Do You" and click "✎ Edit"
    fireEvent.change(screen.getByPlaceholderText('Search catalog to edit...'), {
      target: { value: 'Just Do You' },
    });
    fireEvent.click(screen.getByRole('button', { name: /✎ Edit/i }));

    await waitFor(() => {
      expect(screen.getByText(/Edit Existing Media: Just Do You/i)).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText(/Track or Mix Title/i), {
      target: { value: 'Just Do You (2026 Remaster)' },
    });
    fireEvent.change(screen.getByLabelText(/Genre \/ Tab/i), {
      target: { value: 'Funk & Soul' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Save Changes to Music Player/i }));
    });
    await waitFor(() => {
      expect(screen.getByText(/Changes Saved to Catalog & Player!/i)).toBeInTheDocument();
    });

    // Return to Manage tab: built-in track now shows "Reset Default", custom upload shows "Unlist"
    fireEvent.click(screen.getByRole('button', { name: /Edit & Manage Catalog/i }));
    expect(screen.getByText('Just Do You (2026 Remaster)')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reset Default' }));
    });

    // Clear search and unlist custom uploaded track
    fireEvent.change(screen.getByPlaceholderText('Search catalog to edit...'), {
      target: { value: 'New Holiday Mix' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Unlist' }));
    });

    // Sign out
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    });
    await waitFor(() => {
      expect(screen.getByText(/Music Uploader & Listening Stats/i)).toBeInTheDocument();
    });
  });
});
