import { secureEqual } from '@/lib/auth';
import { rows } from '@/lib/db';
import { sendOutbox } from '@/lib/email';
import { reconcile } from '@/lib/orders';
import { paymentMode, setting } from '@/lib/runtime';
import { cleanupExpiredTryOn } from '@/lib/tryon-jobs';

export async function POST(request: Request) {
  const secret = setting('MAINTENANCE_SECRET');
  if (!secret || secret.length < 32 || !secureEqual(request.headers.get('authorization') ?? '', 'Bearer ' + secret)) {
    return new Response(null, { status: 401 });
  }
  const mode = paymentMode();
  if (mode === 'test' || mode === 'live') {
    const pending = await rows<{ reference: string }>(`
      UPDATE orders SET last_checked_at = now()
      WHERE id IN (SELECT id FROM orders WHERE payment_mode = $1 AND payment_status IN ('pending','failed')
        AND payment_url IS NOT NULL AND created_at > now() - interval '7 days'
        AND (last_checked_at IS NULL OR last_checked_at < now() - interval '15 minutes')
        ORDER BY last_checked_at NULLS FIRST LIMIT 8 FOR UPDATE SKIP LOCKED) RETURNING reference`, [mode]);
    await Promise.allSettled(pending.map(item => reconcile(item.reference)));
  }
  const sent = await sendOutbox();
  const tryOnCleaned = await cleanupExpiredTryOn();
  await rows('DELETE FROM rate_limits WHERE expires_at < now()');
  return Response.json({ sent, tryOnCleaned });
}
