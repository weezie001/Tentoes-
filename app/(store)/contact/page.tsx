import { InquiryForm } from '@/components/inquiry-form';
import { instagram } from '@/lib/editorial';
export const metadata = { title: 'Contact' };
export default function Contact() {
  return <div className="section shell split contact-page">
    <section><p className="mini">Ten Toes Network</p><h1>Get in touch.</h1><p className="lede">Questions about a piece, a delivery or an order?</p><p>If your message is about an order, include the order reference so we can find it.</p><a href={instagram} className="underlined">Find us on Instagram</a></section>
    <InquiryForm />
  </div>;
}
