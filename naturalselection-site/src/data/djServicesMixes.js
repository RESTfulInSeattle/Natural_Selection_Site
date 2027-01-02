// DJ Services sample event mixes (replaces legacy Mixcloud embeds)
// Hosted in AWS S3 bucket: natural-selection-media (us-west-2)

import { buildCanonicalMediaUrls } from './mediaConfig';

export const djServicesMixes = [
  {
    id: 'natural-selection-disco',
    mixTitle: 'Natural Selection Disco',
    artistName: 'Dave Clayton — Event Mix',
    collectionTitle: 'DJ Services Sample Mixes',
    description: 'Uplifting classic disco, boogie, and nu-disco grooves tailored for weddings, receptions, and cocktail hours.',
    genre: 'Disco / Nu-Disco',
    sourceSection: 'dj-services',
    sourceLabel: 'DJ Services',
    sourceRoute: '/dj-services#sample-mixes',
    mediaType: 'event-mix',
    downloadable: true,
    ...buildCanonicalMediaUrls('dj-services/natural-selection-disco', {
      downloadFilename: 'Natural Selection Disco.mp3',
    }),
  },
  {
    id: 'natural-selection-80s',
    mixTitle: 'Natural Selection 80s',
    artistName: 'Dave Clayton — Event Mix',
    collectionTitle: 'DJ Services Sample Mixes',
    description: 'High-energy 1980s dance floor favorites, synth-pop, funk, and timeless sing-along classics.',
    genre: '80s Classics / Retro',
    sourceSection: 'dj-services',
    sourceLabel: 'DJ Services',
    sourceRoute: '/dj-services#sample-mixes',
    mediaType: 'event-mix',
    downloadable: true,
    ...buildCanonicalMediaUrls('dj-services/natural-selection-80s', {
      downloadFilename: 'Natural Selection 80s.mp3',
    }),
  },
  {
    id: 'natural-selection-90s',
    mixTitle: 'Natural Selection 90s',
    artistName: 'Dave Clayton — Event Mix',
    collectionTitle: 'DJ Services Sample Mixes',
    description: 'Golden-era 90s hip-hop, R&B, house, and pop anthems mixed seamlessly for packed dance floors.',
    genre: '90s Hip-Hop / R&B / Pop',
    sourceSection: 'dj-services',
    sourceLabel: 'DJ Services',
    sourceRoute: '/dj-services#sample-mixes',
    mediaType: 'event-mix',
    downloadable: true,
    ...buildCanonicalMediaUrls('dj-services/natural-selection-90s', {
      downloadFilename: 'Natural Selection 90s.mp3',
    }),
  },
  {
    id: 'natural-selection-top-40',
    mixTitle: 'Natural Selection Top 40',
    artistName: 'Dave Clayton — Event Mix',
    collectionTitle: 'DJ Services Sample Mixes',
    description: 'Modern chart-toppers, crowd-pleasing party edits, and open-format transitions for multi-generational events.',
    genre: 'Top 40 / Open Format',
    sourceSection: 'dj-services',
    sourceLabel: 'DJ Services',
    sourceRoute: '/dj-services#sample-mixes',
    mediaType: 'event-mix',
    downloadable: true,
    ...buildCanonicalMediaUrls('dj-services/natural-selection-top-40', {
      downloadFilename: 'Natural Selection Top 40.mp3',
    }),
  },
];
