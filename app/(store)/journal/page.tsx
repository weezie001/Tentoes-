import Link from 'next/link';
import { campaign, journals } from '@/lib/editorial';
export const metadata = { title: 'Journal' };
export default function Journal() {
  return <div className="section shell"><header className="page-hero"><p className="mini">Ten Toes Network</p><h1>THE JOURNAL</h1><p>Campaign photographs, collection notes and work from the archive.</p></header><div className="story-grid">
    {journals.map(story => <Link className="story-card" href={'/journal/' + story.slug} key={story.slug}><img src={'/media/' + story.hero + '.webp'} alt={campaign.find(item => item.file === story.hero)!.alt} width="480" height="640" loading="lazy" /><span className="mini">{story.category}</span><h2>{story.title}</h2><p>{story.intro}</p></Link>)}
  </div></div>;
}
