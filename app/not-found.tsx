import Link from 'next/link';
export default function NotFound() {
  return <section className="section shell prose"><h1>Page unavailable</h1><p>This page or product may have moved.</p><Link className="button dark" href="/">Return to Tentoes</Link></section>;
}
