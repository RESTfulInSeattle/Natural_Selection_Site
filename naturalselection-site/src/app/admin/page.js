import AdminMusicStudio from '@/components/AdminMusicStudio';

export const metadata = {
  title: 'Admin Music Studio | Natural Selection',
  description:
    'Private admin portal for uploading MP3 audio and JPG cover art to AWS S3 and viewing Natural Selection listening statistics.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  return (
    <div className="min-h-screen theme-page">
      <AdminMusicStudio />
    </div>
  );
}
