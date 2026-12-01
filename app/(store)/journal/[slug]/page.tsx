import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { campaign, instagram, journals, reel } from '@/lib/editorial';
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const story = journals.find(item => item.slug === slug);
  return { title: story?.title ?? 'Journal', description: story?.intro };
}
export default async function Story({ params }: Props) {
  const { slug } = await params;
  const story = journals.find(item => item.slug === slug);
  if (!story) notFound();
  return <article className="section shell journal-detail">
    <Link className="underlined" href="/journal">All stories</Link><p className="mini">{story.category}</p><h1>{story.title}</h1><p className="lede">{story.intro}</p>
    <div className="journal-copy">{story.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>
    <div className="story-grid journal-photos">{story.images.map(id => {
      const photo = campaign.find(item => item.file === id)!;
      return <figure key={id}>
        <img src={'/media/' + photo.file + '.webp'} alt={photo.alt} width="480" height="640" loading="lazy" />
        <figcaption><a className="underlined" href={photo.source}>{photo.source === instagram ? 'Ten Toes on Instagram' : 'View original post'}</a></figcaption>
      </figure>;
    })}</div>
    {slug === 'project-worldwide' && <div className="button-row"><Link className="button dark" href="/">Browse the rack</Link><a className="underlined" href={reel}>Watch the original reel</a></div>}
  </article>;
}
