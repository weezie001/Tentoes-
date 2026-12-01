import { validSignature } from '@/lib/paystack';
import { reconcile } from '@/lib/orders';

export async function POST(request: Request) {
  const body = await request.text();
  if (body.length > 100000 || !validSignature(body, request.headers.get('x-paystack-signature'))) return new Response(null, { status: 401 });
  try {
    const event = JSON.parse(body);
    if (event.event === 'charge.success' && typeof event.data?.reference === 'string') await reconcile(event.data.reference);
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
