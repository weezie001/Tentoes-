import { InquiryForm } from '@/components/inquiry-form';
import { instagram } from '@/lib/editorial';
import { clientReview } from '@/lib/runtime';
export const metadata = { title: 'Contact' };
export default function Contact() {
  const review = clientReview();
  return <div className="section shell split contact-page">
    <section>
      <p className="mini">Ten Toes Network</p><h1>Get in touch.</h1>
      <p className="lede">{review ? 'Questions about Tentoes or the collection?' : 'Questions about a piece, a delivery or an order?'}</p>
      {!review && <p>If your message is about an order, include the order reference so we can find it.</p>}
      <a href={instagram} className="underlined">Find us on Instagram</a>
    </section>
    {!review && <InquiryForm />}
  </div>;
}
