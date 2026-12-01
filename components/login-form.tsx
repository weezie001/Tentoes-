'use client';
import { useActionState } from 'react';
import { login } from '@/app/admin/login/actions';

export function LoginForm() {
  const [error, action, busy] = useActionState(login, '');
  return <form action={action} className="form-sheet">
    <label>Staff password<input required name="password" type="password" maxLength={128} autoComplete="current-password" /></label>
    {error && <p className="notice" role="alert">{error}</p>}
    <button className="button red block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
  </form>;
}
