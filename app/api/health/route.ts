import { rows } from '@/lib/db';
import { clientReview } from '@/lib/runtime';
import { storefrontMode } from '@/lib/catalogue';
import { tryOnSettings } from '@/lib/tryon-jobs';
export const dynamic = 'force-dynamic';
export async function GET() {
  if (clientReview()) {
    const [mode, tryOn] = await Promise.all([storefrontMode(), tryOnSettings()]);
    return Response.json({
      ready: true,
      mode: 'client-review',
      checkout: mode === 'rehearsal' ? 'rehearsal' : 'closed',
      tryOn: { enabled: tryOn.aiEnabled, provider: tryOn.provider, liveAi: tryOn.liveAi }
    }, { headers: { 'Cache-Control': 'no-store' } });
  }
  try {
    await rows('SELECT 1 FROM shop_settings WHERE id = 1');
    const tryOn = await tryOnSettings();
    return Response.json({
      ready: true,
      tryOn: { enabled: tryOn.aiEnabled, provider: tryOn.provider, liveAi: tryOn.liveAi }
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ ready: false }, { status: 503 });
  }
}
