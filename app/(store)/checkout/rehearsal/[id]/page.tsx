import { notFound, redirect } from 'next/navigation';
import { authorizedOrder, getCustomerOrder, orderLink } from '@/lib/orders';
import { hostedRehearsal, localDemo } from '@/lib/runtime';
import { money } from '@/lib/types';
export const metadata = { title: 'Rehearsal payment', robots: { index: false } };

export default async function Rehearsal({ params, searchParams }: { params: Promise<{id: string}>; searchParams: Promise<{t?: string}> }) {
  const { id } = await params;
  const { t } = await searchParams;
  const hosted = hostedRehearsal();
  if ((!hosted && !localDemo()) || !authorizedOrder(id, t)) notFound();
  const result = await getCustomerOrder(id);
  if (!result || result.order.payment_mode !== 'demo') notFound();
  const { order } = result;
  if (order.payment_status !== 'pending' || order.reservation_until.getTime() <= Date.now()) redirect(orderLink(id));
  return <section className="section shell prose">
    <p className="mini">{hosted ? 'Tentoes client review' : 'Local store rehearsal'}</p><h1>Test payment</h1>
    <p>Choose a payment result to try the next step in the order. This is a simulation with no charge.</p>
    <p>Total <strong>{money(order.total_kobo)}</strong></p>
    <form method="post" action={'/api/checkout/rehearse/' + id} className="button-row">
      <input type="hidden" name="t" value={t} />
      <button name="outcome" value="success" className="button red">Simulate successful payment</button>
      <button name="outcome" value="failed" className="button secondary">Simulate failed payment</button>
    </form>
  </section>;
}
