import { rows } from '@/lib/db';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    await rows('SELECT 1 FROM shop_settings WHERE id = 1');
    return Response.json({ ready: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ ready: false }, { status: 503 });
  }
}
