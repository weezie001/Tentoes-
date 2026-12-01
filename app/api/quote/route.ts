import { apiError, json, sameOrigin } from '@/lib/http';
import { quote } from '@/lib/orders';
import { entries, uuid } from '@/lib/validation';
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const data = await json(request);
    return Response.json(await quote(entries(data?.items, true), data?.zoneId ? uuid(data.zoneId, 'Delivery area') : null));
  } catch (error) {
    return apiError(error);
  }
}
