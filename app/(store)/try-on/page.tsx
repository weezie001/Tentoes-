import type { Metadata } from 'next';
import { TryOnStudio } from '@/components/try-on-studio';
import { catalogue } from '@/lib/catalogue';

export const metadata: Metadata = {
  title: 'AI Try-On',
  description: 'Preview a Tentoes piece on your own photo before you shop.'
};

type Props = { searchParams: Promise<{ piece?: string }> };

export default async function TryOnPage({ searchParams }: Props) {
  const [products, query] = await Promise.all([catalogue(), searchParams]);
  return <div className="section shell try-on-page">
    <header className="page-hero try-on-hero">
      <p className="mini">Ten Toes Network / Starter AI</p>
      <h1>TRY IT ON.</h1>
      <p className="lede">Upload a photo, choose a piece, and build a Tentoes look before you buy. The starter fitting preview runs in your browser, so your photo is not uploaded or stored.</p>
    </header>
    <TryOnStudio products={products} initialSlug={query.piece} />
  </div>;
}
