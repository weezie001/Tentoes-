import Link from 'next/link';
import { campaign, instagram, waitlist } from '@/lib/editorial';

const pieces = [
  {
    name: 'Footprint graphic tee',
    detail: 'White tee with the Tentoes signature print',
    image: '/media/reel-piece-0.webp',
    alt: 'White tee printed with the black Tentoes footprint',
    story: 'project-worldwide',
    layout: 'cutout'
  },
  {
    name: 'Charcoal set',
    detail: 'Matching layers with embroidered details',
    image: '/media/campaign/charcoal-bench.webp',
    alt: 'A model in the charcoal jacket and trousers seated on a bench',
    story: 'city-layers',
    layout: 'photo'
  },
  {
    name: 'Footprint duffel',
    detail: 'Black and white bag from the olive shoot',
    image: '/media/campaign/olive-detail.webp',
    alt: 'The black and white footprint duffel carried with an olive outfit',
    story: 'away-from-the-studio',
    layout: 'photo'
  }
] as const;

const instagramPhotos = ['studio', 'harbour', 'waterfront', 'curtain', 'portrait'] as const;

export function CollectionPreview() {
  return <section className="section shell home-collection" id="featured-collection" aria-labelledby="featured-collection-title">
    <div className="section-heading">
      <div>
        <h2 id="featured-collection-title" className="home-section-title">Collection Preview</h2>
        <p>Explore a few pieces from the Tentoes campaign archive.</p>
      </div>
      <Link href="/shop" className="underlined">Browse the collection</Link>
    </div>
    <div className="home-pieces">
      {pieces.map(piece => <Link href={'/journal/' + piece.story} className="home-piece" key={piece.name}>
        <div className="home-piece-photo" data-layout={piece.layout}>
          <img src={piece.image} alt={piece.alt} width="480" height="552" loading="lazy" />
        </div>
        <h3>{piece.name}</h3>
        <p>{piece.detail}</p>
      </Link>)}
    </div>
  </section>;
}

export function JournalFeature() {
  return <section className="home-journal-feature" id="journal-feature" aria-labelledby="journal-feature-title">
    <div className="home-feature-photos">
      <img src="/media/clinic.webp" alt="Two models in dark Tentoes pieces outside a vintage ambulance" width="480" height="640" loading="lazy" />
      <img src="/media/phone-booth.webp" alt="A full-length look from the shoot with a red telephone at the model’s feet" width="480" height="640" loading="lazy" />
    </div>
    <div className="home-feature-copy shell">
      <p className="mini">From the Journal</p>
      <h2 id="journal-feature-title">The Red Line</h2>
      <p>A vintage ambulance, black layers and a red telephone running through the whole shoot.</p>
      <Link href="/journal/the-red-line" className="button light">Read the story</Link>
    </div>
  </section>;
}

export function InstagramGallery() {
  return <section className="section shell home-instagram" aria-labelledby="home-instagram-title">
    <div className="section-heading">
      <h2 id="home-instagram-title" className="home-section-title">From Instagram</h2>
      <a href={instagram} className="underlined">@tentoesnetworkworldwide</a>
    </div>
    <div className="home-instagram-grid">
      {instagramPhotos.map(file => {
        const photo = campaign.find(item => item.file === file)!;
        return <a href={photo.source} className="home-instagram-photo" key={photo.file}>
          <img src={'/media/' + photo.file + '.webp'} alt={photo.alt} width="480" height="576" loading="lazy" />
        </a>;
      })}
    </div>
  </section>;
}

export function DropUpdates() {
  return <section className="home-drop" id="drop-updates" aria-labelledby="drop-updates-title">
    <div className="home-drop-content shell">
      <div>
        <h2 id="drop-updates-title" className="home-section-title">Get the Next Drop</h2>
        <p>Get an email when the next Tentoes collection opens.</p>
      </div>
      <a href={waitlist} className="button light">Join the waitlist</a>
    </div>
  </section>;
}
