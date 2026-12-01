import { notFound, redirect } from 'next/navigation';
import { authorizedOrder, getOrder, orderLink } from '@/lib/orders';
import { localDemo } from '@/lib/runtime';
import { money } from '@/lib/types';
export const metadata = { title: 'Rehearsal payment', robots: { index: false } };

export default async function Rehearsal({ params, searchParams }: { params: Promise<{id: string}>; searchParams: Promise<{t?: string}> }) {
  const { id } = await params;
  const { t } = await searchParams;
  if (!localDemo() || !authorizedOrder(id, t)) notFound();
  const result = await getOrder(id);
  if (!result || result.order.payment_mode !== 'demo') notFound();
  const { order } = result;
  if (order.payment_status !== 'pending' || order.reservation_until.getTime() <= Date.now()) redirect(orderLink(id));
  return <section className="section shell prose">
    <p className="mini">Local store rehearsal</p><h1>Test payment</h1>
    <p>No money will be charged. Choose a result to verify how the store handles payment and inventory.</p>
    <p>Total <strong>{money(order.total_kobo)}</strong></p>
    <form method="post" action={'/api/checkout/rehearse/' + id} className="button-row">
      <input type="hidden" name="t" value={t} />
      <button name="outcome" value="success" className="button red">Simulate successful payment</button>
      <button name="outcome" value="failed" className="button secondary">Simulate failed payment</button>
    </form>
  </section>;
}
