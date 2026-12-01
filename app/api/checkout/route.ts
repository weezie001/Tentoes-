import { apiError, json, sameOrigin } from '@/lib/http';
import { limit } from '@/lib/limits';
import { checkout, checkoutInput } from '@/lib/orders';
import { clientReview } from '@/lib/runtime';

export async function POST(request: Request) {
  if (clientReview()) return Response.json({ error: 'Sales open soon.' }, { status: 409 });
  try {
    sameOrigin(request);
    await limit('checkout', 35, 10);
    return Response.json(await checkout(checkoutInput(await json(request))));
  } catch (error) {
    return apiError(error);
  }
}
