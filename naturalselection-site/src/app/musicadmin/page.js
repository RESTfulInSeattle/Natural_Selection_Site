import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import AdminMusicStudio from '@/components/AdminMusicStudio';
import { isAllowedAdminHostname } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Music Studio | Natural Selection Music',
  description: 'Private Natural Selection Music administration studio.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      'max-snippet': -1,
    },
  },
};

export default async function MusicAdminPage() {
  const hdrs = await headers();
  const host = hdrs?.get?.('x-forwarded-host') || hdrs?.get?.('host') || '';
  if (host && !isAllowedAdminHostname(host)) {
    notFound();
  }

  return (
    <div className="min-h-screen theme-page">
      <AdminMusicStudio />
    </div>
  );
}
