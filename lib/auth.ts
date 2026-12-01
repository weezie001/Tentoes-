import 'server-only';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { localDemo, origin, setting } from './runtime';

const name = 'tentoes_staff';
const lifetime = 8 * 60 * 60;
export const reviewPassword = 'tentoes-review-local';

function sessionSignature(value: string) {
  const secret = setting('SESSION_SECRET');
  if (!secret || secret.length < 32) return null;
  return createHmac('sha256', secret).update('tentoes-staff:' + value).digest('hex');
}

export function secureEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function passwordMatches(password: string) {
  if (!password || password.length > 128) return false;
  const hash = setting('ADMIN_PASSWORD_HASH');
  if (!hash) return localDemo() && secureEqual(password, reviewPassword);
  if (!/^[a-f0-9]{32}:[a-f0-9]{128}$/.test(hash)) return false;
  const [salt, digest] = hash.split(':');
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(digest, 'hex'));
}

export async function signIn() {
  const claims = String(Date.now() + lifetime * 1000) + '.' + randomBytes(16).toString('hex');
  const signature = sessionSignature(claims);
  if (!signature) throw new Error('SESSION_SECRET must be configured');
  (await cookies()).set(name, claims + '.' + signature, {
    httpOnly: true, secure: origin().startsWith('https:'), sameSite: 'lax', path: '/admin', maxAge: lifetime
  });
}

export async function signOut() {
  (await cookies()).set(name, '', { httpOnly: true, secure: origin().startsWith('https:'), sameSite: 'lax', path: '/admin', maxAge: 0 });
}

export async function isStaff() {
  const value = (await cookies()).get(name)?.value;
  if (!value || !/^\d{13}\.[a-f\d]{32}\.[a-f\d]{64}$/.test(value)) return false;
  const [expires, nonce, actual] = value.split('.');
  const signature = sessionSignature(expires + '.' + nonce);
  return Number(expires) > Date.now() && !!signature && secureEqual(signature, actual);
}

export async function requireStaff() {
  if (!await isStaff()) redirect('/admin/login');
}
