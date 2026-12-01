'use server';

import { randomUUID } from 'node:crypto';
import { transaction } from '@/lib/db';
import { limit } from '@/lib/limits';
import { clientReview, setting } from '@/lib/runtime';
import { email, InputError, text } from '@/lib/validation';

export async function submitInquiry(_old: { message: string; success: boolean }, form: FormData) {
  if (clientReview()) return { message: 'Contact Tentoes on Instagram.', success: false };
  try {
    await limit('contact', 8, 10);
    const name = text(form.get('name'), 'Name', 120);
    const address = email(form.get('email'));
    const topic = text(form.get('topic'), 'Topic', 64);
    const message = text(form.get('message'), 'Message', 3000, 10);
    if (form.get('website')) return { message: 'Your message has been received.', success: true };
    const id = randomUUID();
    await transaction(async client => {
      await client.query('INSERT INTO inquiries(id,name,email,topic,message) VALUES ($1,$2,$3,$4,$5)', [id, name, address, topic, message]);
      if (setting('SUPPORT_TO')) await client.query("INSERT INTO email_outbox(id,kind,source_id) VALUES ($1,'inquiry',$2)", [randomUUID(), id]);
    });
    return { message: 'Your message has been received.', success: true };
  } catch (error) {
    return { message: error instanceof InputError ? error.message : 'Your message could not be sent. Try again or contact us on Instagram.', success: false };
  }
}
