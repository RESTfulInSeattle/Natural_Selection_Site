import { redirect } from 'next/navigation';

export default async function PlaylistToCrateRedirectPage({ searchParams }) {
  const resolved = searchParams ? await searchParams : {};
  const url = typeof resolved?.url === 'string' ? resolved.url.trim() : '';
  if (url) {
    redirect(`/dj-tools/find-on-bandcamp?url=${encodeURIComponent(url)}`);
  }
  redirect('/dj-tools/find-on-bandcamp');
}
