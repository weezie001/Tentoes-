import { BagContents } from '@/components/checkout';
export const metadata = { title: 'Your bag', robots: { index: false } };
export default function Bag() {
  return <section className="section shell"><div className="page-hero"><h1>Your bag</h1></div><BagContents /></section>;
}
