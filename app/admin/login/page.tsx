import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { LoginForm } from '@/components/login-form';
import { isStaff, reviewAdminReady, reviewPassword } from '@/lib/auth';
import { clientReview, localDemo } from '@/lib/runtime';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Staff sign-in', robots: { index: false, follow: false } };

export default async function Login() {
  if (clientReview() && !reviewAdminReady()) notFound();
  if (await isStaff()) redirect('/admin');
  return <main className="login-page"><section><Link href="/" className="wordmark"><img src="/media/footprint.png" alt="" width="41" height="45" /><span>Ten Toes<span>Network Worldwide</span></span></Link>
    <h1>Staff sign-in</h1><LoginForm />
    {localDemo() && <p className="notice">Local rehearsal password: <code>{reviewPassword}</code></p>}
    <Link href="/" className="underlined">Back to storefront</Link>
  </section></main>;
}
