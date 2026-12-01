import type { Metadata } from 'next';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-700.css';
import './global.css';

export const metadata: Metadata = {
  title: { default: 'Ten Toes Network Worldwide', template: '%s | Ten Toes Network' },
  description: 'Ten Toes Network Worldwide. Browse the rack, discover the collection and explore the campaign archive.',
  icons: { icon: '/media/footprint.png' }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
