import type { Metadata } from 'next';
import { TryOnStudio } from '@/components/try-on-studio';
import { catalogue, storefrontMode } from '@/lib/catalogue';
import { tryOnSettings } from '@/lib/tryon-jobs';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'AI Try-On',
  description: 'Upload a photo, preview Tentoes garments with AI virtual fitting, build full outfits, and add your size straight to your bag.'
};

type Props = { searchParams: Promise<{ piece?: string; colour?: string }> };

export default async function TryOnPage({ searchParams }: Props) {
  const [products, mode, settings, query] = await Promise.all([
    catalogue(),
    storefrontMode(),
    tryOnSettings(),
    searchParams
  ]);
  return <div className="section shell try-on-page">
    <header className="page-hero try-on-hero">
      <p className="mini">Ten Toes Network / {settings.liveAi ? 'Live AI Fitting' : 'Try-On Studio'}</p>
      <h1>TRY IT ON.</h1>
      <p className="lede">
        Upload a front-facing photo, test Tentoes pieces individually or layered as a full outfit, check your size, and add straight to your bag.
        Uploaded photos have EXIF metadata stripped and temporary previews expire automatically within 24 hours.
      </p>
    </header>
    <TryOnStudio
      products={products}
      initialSlug={query.piece}
      initialColour={query.colour}
      storeMode={mode}
      aiEnabled={settings.aiEnabled}
      liveAi={settings.liveAi}
      providerLabel={settings.providerLabel}
    />
  </div>;
}
