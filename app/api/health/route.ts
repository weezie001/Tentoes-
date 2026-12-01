import { rows } from '@/lib/db';
import { clientReview } from '@/lib/runtime';
import { storefrontMode } from '@/lib/catalogue';
export const dynamic = 'force-dynamic';
export async function GET() {
  if (clientReview()) return Response.json({ ready: true, mode: 'client-review', checkout: await storefrontMode() === 'rehearsal' ? 'rehearsal' : 'closed' }, { headers: { 'Cache-Control': 'no-store' } });
  try {
    await rows('SELECT 1 FROM shop_settings WHERE id = 1');
    return Response.json({ ready: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ ready: false }, { status: 503 });
  }
}
