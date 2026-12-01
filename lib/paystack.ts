import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { setting } from './runtime';

export type Payment = { reference: string; currency: string; amount: number; status: string; domain?: string };

type PaystackResponse<T> = { status: boolean; data?: T };

async function request<T>(path: string, body?: Record<string, unknown>): Promise<T | null> {
  const key = setting('PAYSTACK_SECRET_KEY');
  if (!key) throw new Error('Paystack is not configured');
  const response = await fetch('https://api.paystack.co' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(8500)
  });
  if (!body && response.status === 404) return null;
  const result = (await response.json()) as PaystackResponse<T>;
  if (!response.ok || !result.status || !result.data) throw new Error('Paystack rejected the request (' + response.status + ')');
  return result.data;
}

export async function initializePayment(data: { email: string; total: number; reference: string; callback: string }) {
  const response = await request<{ authorization_url: string }>('/transaction/initialize', {
    email: data.email, amount: String(data.total), currency: 'NGN', reference: data.reference, callback_url: data.callback
  });
  const url = new URL(response?.authorization_url ?? '');
  if (url.protocol !== 'https:' || url.hostname !== 'checkout.paystack.com' || url.port || url.username || url.password) {
    throw new Error('Invalid Paystack checkout URL');
  }
  return url.toString();
}

export function verifyPayment(reference: string) {
  return request<Payment>('/transaction/verify/' + encodeURIComponent(reference));
}

export function validSignature(body: string, signature: string | null) {
  const key = setting('PAYSTACK_SECRET_KEY');
  if (!key || !signature || !/^[a-f\d]{128}$/i.test(signature)) return false;
  const expected = createHmac('sha512', key).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}
