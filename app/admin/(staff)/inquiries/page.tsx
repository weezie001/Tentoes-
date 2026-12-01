import { requireStaff } from '@/lib/auth';
import { notFound } from 'next/navigation';
import { dateTime, Result, StaffHeading } from '@/components/staff';
import { rows } from '@/lib/db';
import { clientReview } from '@/lib/runtime';
import { resolveMessage } from '../actions';

export default async function StaffInquiries({ searchParams }: { searchParams: Promise<{result?: string}> }) {
  await requireStaff();
  if (clientReview()) notFound();
  const list = await rows<{id: string; name: string; email: string; topic: string; message: string; handled: boolean; created_at: Date}>('SELECT * FROM inquiries ORDER BY handled, created_at DESC LIMIT 100');
  return <><StaffHeading title="Inquiries" note="Messages sent from the storefront contact form." /><Result value={(await searchParams).result} />
    {!list.length && <p>No inquiries yet.</p>}
    {list.map(message => <article className="staff-box" key={message.id}><div className="spread"><h2>{message.topic}</h2><span className="status-pill">{message.handled ? 'Resolved' : 'Open'}</span></div>
      <p><strong>{message.name}</strong> · {message.email}<br /><small>{dateTime(message.created_at)}</small></p>
      <p className="inquiry-message">{message.message}</p>
      <form action={resolveMessage}><input name="id" type="hidden" value={message.id} /><input name="handled" type="hidden" value={String(!message.handled)} /><button className="button secondary small">{message.handled ? 'Reopen' : 'Mark resolved'}</button></form>
    </article>)}
  </>;
}
