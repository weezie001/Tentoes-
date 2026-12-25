import { isStaff } from '@/lib/auth';
import { rows } from '@/lib/db';
import type { Order } from '@/lib/orders';
import { recentReviewOrders } from '@/lib/review-orders';
import { clientReview } from '@/lib/runtime';

export const dynamic = 'force-dynamic';

function csvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) return '"' + str.replaceAll('"', '""') + '"';
  return str;
}

export async function GET() {
  if (!await isStaff()) return new Response('Unauthorized', { status: 401 });

  const header = [
    'Reference', 'Placed', 'PaymentStatus', 'FulfillmentStatus', 'Mode',
    'Customer', 'Email', 'Phone', 'Address', 'City', 'Zone',
    'SubtotalNGN', 'DeliveryNGN', 'TotalNGN', 'Tracking'
  ];

  const lines: string[] = [header.join(',')];

  if (clientReview()) {
    const orders = await recentReviewOrders();
    for (const order of orders) {
      lines.push([
        order.reference,
        order.created_at.toISOString(),
        order.payment_status,
        order.fulfillment_status,
        order.payment_mode,
        'Review sample',
        '',
        '',
        '',
        '',
        order.zone,
        (order.subtotal_kobo / 100).toFixed(2),
        (order.delivery_kobo / 100).toFixed(2),
        (order.total_kobo / 100).toFixed(2),
        order.tracking ?? ''
      ].map(csvCell).join(','));
    }
  } else {
    const orders = await rows<Order>('SELECT * FROM orders ORDER BY created_at DESC LIMIT 1000');
    for (const order of orders) {
      lines.push([
        order.reference,
        order.created_at.toISOString(),
        order.payment_status,
        order.fulfillment_status,
        order.payment_mode,
        order.name,
        order.email,
        order.phone,
        order.address,
        order.city,
        order.zone,
        (order.subtotal_kobo / 100).toFixed(2),
        (order.delivery_kobo / 100).toFixed(2),
        (order.total_kobo / 100).toFixed(2),
        order.tracking ?? ''
      ].map(csvCell).join(','));
    }
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(lines.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="tentoes-orders-${stamp}.csv"`,
      'Cache-Control': 'no-store'
    }
  });
}
