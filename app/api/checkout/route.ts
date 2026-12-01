import { apiError, json, sameOrigin } from '@/lib/http';
import { limit } from '@/lib/limits';
import { checkout, checkoutInput } from '@/lib/orders';

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    await limit('checkout', 35, 10);
    return Response.json(await checkout(checkoutInput(await json(request))));
  } catch (error) {
    return apiError(error);
  }
}
