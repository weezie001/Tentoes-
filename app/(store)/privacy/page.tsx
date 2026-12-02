import Link from 'next/link';
export const metadata = { title: 'Privacy' };
export default function Privacy() {
  return <article className="section shell prose"><h1>Privacy</h1><h2>Shopping and orders</h2><p>Your bag is stored in your browser. During checkout, Tentoes collects the name, contact details and address needed to confirm and fulfil your order. Paystack handles payment details on its checkout page. Tentoes stores payment references and order status.</p><h2>Display currency</h2><p>The website uses your approximate country to suggest a display currency. If you pick a different currency, your browser saves that preference in a cookie.</p><h2>Contact</h2><p>If you contact us, we keep your email and message so the team can respond. Contact Tentoes to ask about an order or request access to or correction of your details.</p><Link className="button dark" href="/contact">Contact Tentoes</Link></article>;
}
