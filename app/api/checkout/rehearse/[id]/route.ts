import { NextResponse } from 'next/server';
import { apiError, sameOrigin } from '@/lib/http';
import { authorizedOrder, getOrder, orderLink, settle } from '@/lib/orders';
import { localDemo, origin } from '@/lib/runtime';
import { InputError } from '@/lib/validation';

export async function POST(request: Request, { params }: { params: Promise<{id: string}> }) {
  try {
    if (!localDemo()) return new Response(null, { status: 404 });
    sameOrigin(request);
    const { id } = await params;
    const form = await request.formData();
    const token = form.get('t');
    if (typeof token !== 'string' || !authorizedOrder(id, token)) return new Response(null, { status: 404 });
    const result = await getOrder(id);
    if (!result || result.order.payment_mode !== 'demo') return new Response(null, { status: 404 });
    const outcome = form.get('outcome');
    if (outcome !== 'success' && outcome !== 'failed') throw new InputError('Choose a test result.');
    if (result.order.payment_status === 'pending' && result.order.reservation_until.getTime() > Date.now()) {
      await settle(id, { reference: result.order.reference, amount: result.order.total_kobo, currency: 'NGN', status: outcome, domain: 'demo' });
    }
    return NextResponse.redirect(new URL(orderLink(id), origin()), 303);
  } catch (error) {
    return apiError(error);
  }
}
