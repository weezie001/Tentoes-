'use client';
import { useActionState } from 'react';
import { submitInquiry } from '@/app/(store)/contact/actions';
export function InquiryForm() {
  const [state, action, busy] = useActionState(submitInquiry, { message: '', success: false });
  return <form action={action} className="form-sheet">
    <label>Name<input name="name" required maxLength={120} autoComplete="name" /></label>
    <label>Email<input name="email" required type="email" maxLength={200} autoComplete="email" /></label>
    <label>Topic<select name="topic"><option>Product question</option><option>Order or delivery</option><option>Collaboration</option><option>Other</option></select></label>
    <label>Message<textarea name="message" required minLength={10} maxLength={3000} rows={5} /></label>
    <div hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    {state.message && <p className="notice" role={state.success ? 'status' : 'alert'}>{state.message}</p>}
    <button className="button red" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
  </form>;
}
