import Link from 'next/link';
import { campaign, journals } from '@/lib/editorial';

const looks = [
  { slug: 'city-layers', file: 'campaign/charcoal-portrait', caption: 'Charcoal layers and embroidery' },
  { slug: 'away-from-the-studio', file: 'campaign/olive-full', caption: 'Olive set and footprint duffel' },
  { slug: 'the-red-line', file: 'red-line', caption: 'Black layers and a red telephone' }
] as const;

export function Lookbook() {
  return <section className="section shell lookbook" aria-labelledby="lookbook-title">
    <div className="section-heading">
      <h2 id="lookbook-title">The Lookbook</h2>
      <Link className="underlined" href="/journal">Read the journal</Link>
    </div>
    <div className="lookbook-grid">
      {looks.map(look => {
        const photo = campaign.find(item => item.file === look.file)!;
        const story = journals.find(item => item.slug === look.slug)!;
        return <Link className="lookbook-card" href={'/journal/' + story.slug} key={story.slug}>
          <img src={'/media/' + photo.file + '.webp'} alt={photo.alt} width="480" height="640" loading="lazy" />
          <div className="lookbook-copy"><h3>{story.title}</h3><p>{look.caption}</p></div>
        </Link>;
      })}
    </div>
  </section>;
}
