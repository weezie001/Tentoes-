import { NextResponse } from 'next/server';
import { authorizedOrder, orderLink, reconcile } from '@/lib/orders';
import { origin } from '@/lib/runtime';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('order') ?? '';
  const token = searchParams.get('t');
  const reference = searchParams.get('reference') ?? searchParams.get('trxref') ?? '';
  if (!authorizedOrder(id, token)) return NextResponse.redirect(new URL('/checkout', origin()));
  try {
    if (reference) await reconcile(reference, id);
  } catch {
    console.warn('Paystack returned before the order could be reconciled.');
  }
  return NextResponse.redirect(new URL(orderLink(id), origin()), 303);
}
