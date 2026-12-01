'use server';

import { redirect } from 'next/navigation';
import { passwordMatches, signIn } from '@/lib/auth';
import { limit } from '@/lib/limits';
import { InputError } from '@/lib/validation';

export async function login(_old: string, form: FormData) {
  try {
    await limit('login', 8, 15);
    if (!passwordMatches(String(form.get('password') ?? ''))) return 'That password did not match.';
    await signIn();
  } catch (error) {
    return error instanceof InputError ? error.message : 'Sign-in is unavailable. Contact the store administrator.';
  }
  redirect('/admin');
}
