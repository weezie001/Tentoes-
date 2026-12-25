import 'server-only';
import { db, rows } from './db';
import { getOrder, orderLink } from './orders';
import { origin, runtime, setting } from './runtime';
import { money } from './types';

type Job = { id: string; kind: 'inquiry' | 'receipt' | 'dispatch'; source_id: string; attempts: number };
type Inquiry = { name: string; email: string; topic: string; message: string };

export async function sendOutbox(sourceId?: string) {
  const { env } = runtime();
  const from = setting('EMAIL_FROM');
  if (!env.EMAIL || !from) return 0;
  const sender = env.EMAIL;
  let sent = 0;
  // Lease jobs before calling the provider, so concurrent callbacks don't send the same receipt.
  const jobs = await rows<Job>(`
    UPDATE email_outbox AS job SET attempts = attempts + 1, available_at = now() + interval '5 minutes'
    WHERE id IN (
      SELECT id FROM email_outbox WHERE sent_at IS NULL AND available_at <= now() AND attempts < 8
        AND ($1::uuid IS NULL OR source_id = $1) ORDER BY available_at LIMIT 12 FOR UPDATE SKIP LOCKED
    ) RETURNING id, kind, source_id, attempts`, [sourceId ?? null]);
  for (const job of jobs) {
    try {
      if (job.kind === 'receipt') {
        const result = await getOrder(job.source_id);
        if (!result || result.order.payment_status !== 'paid') continue;
        const { order, items } = result;
        await sender.send({
          from, to: order.email, subject: 'Tentoes order ' + order.reference,
          text: ['Thank you for your order from Ten Toes Network.', '',
            ...items.map(item => item.quantity + ' × ' + item.name + ' (' + item.colour + ' / ' + item.size + ')'),
            'Total paid: ' + money(order.total_kobo), 'Delivery: ' + order.estimated_delivery, '',
            'View your order: ' + origin() + orderLink(order.id)].join('\n')
        });
      } else if (job.kind === 'dispatch') {
        const result = await getOrder(job.source_id);
        if (!result || result.order.payment_status !== 'paid') continue;
        const { order, items } = result;
        await sender.send({
          from, to: order.email, subject: 'Your Tentoes order ' + order.reference + ' has been dispatched',
          text: [
            'Your Ten Toes Network order is on the way.',
            '',
            ...items.map(item => item.quantity + ' × ' + item.name + ' (' + item.colour + ' / ' + item.size + ')'),
            order.tracking ? 'Tracking reference: ' + order.tracking : '',
            'Delivery area: ' + order.zone + ' (' + order.estimated_delivery + ')',
            '',
            'View your order: ' + origin() + orderLink(order.id)
          ].filter(Boolean).join('\n')
        });
      } else {
        const to = setting('SUPPORT_TO');
        if (!to) continue;
        const [inquiry] = await rows<Inquiry>('SELECT name, email, topic, message FROM inquiries WHERE id = $1', [job.source_id]);
        if (!inquiry) continue;
        await sender.send({
          from, to, subject: 'New Tentoes inquiry', replyTo: inquiry.email,
          text: [inquiry.name, inquiry.email, inquiry.topic, '', inquiry.message].join('\n')
        });
      }
      await db(client => client.query('UPDATE email_outbox SET sent_at = now() WHERE id = $1', [job.id]));
      sent++;
    } catch {
      await db(client => client.query('UPDATE email_outbox SET available_at = now() + make_interval(mins => $2) WHERE id = $1',
        [job.id, Math.min(120, 5 * 2 ** job.attempts)]));
    }
  }
  return sent;
}
