import Link from 'next/link';
import { instagram } from '@/lib/editorial';
export const metadata = { title: 'About Tentoes' };
export default function About() {
  return <div className="section shell split editorial-page">
    <section>
      <p className="mini">Ten Toes Network Worldwide</p><h1>Wear confidence.</h1>
      <p className="lede">Tentoes is a fashion brand building a worldwide community for creatives.</p>
      <p>Clothes give us a way to express who we are. We want Tentoes to give people somewhere to take that expression further, by showing their work, telling their stories and finding people to make things with.</p>
      <h2>Build community.</h2>
      <p>Creative Connect and Confidence Stories are part of that vision. We want creatives to have a place to be seen and a way to meet collaborators, share what they’ve learnt and find new opportunities.</p>
      <div className="button-row"><Link href="/shop" className="button dark">View the collection</Link><a href={instagram} className="underlined">Follow on Instagram</a></div>
    </section>
    <img src="/media/campaign/together.webp" alt="Two people in black Tentoes streetwear leaning together by a railing" width="1376" height="1720" />
  </div>;
}
