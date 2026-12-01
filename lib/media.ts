import 'server-only';
import { randomUUID } from 'node:crypto';
import { rows } from './db';
import { localDemo, runtime } from './runtime';
import { InputError } from './validation';

async function imageContent(file: File) {
  if (file.size > 4_000_000) throw new InputError('Photo must be under 4 MB.');
  const data = await file.arrayBuffer();
  const bytes = Buffer.from(data);
  if (bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return { data, type: 'image/jpeg' };
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { data, type: 'image/png' };
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return { data, type: 'image/webp' };
  throw new InputError('Upload a JPEG, PNG or WebP image.');
}

export async function storePhoto(file: File) {
  const { data, type } = await imageContent(file);
  const key = randomUUID();
  const { env } = runtime();
  if (env.PRODUCT_MEDIA) await env.PRODUCT_MEDIA.put(key, data, { httpMetadata: { contentType: type } });
  else if (localDemo()) await rows('INSERT INTO local_media(id, content_type, data) VALUES ($1,$2,$3)', [key, type, Buffer.from(data)]);
  else throw new InputError('Product media storage is not configured.');
  return '/api/media/' + key;
}

export async function servePhoto(id: string, ifNoneMatch: string | null) {
  if (!/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/.test(id)) return new Response(null, { status: 404 });
  const { env } = runtime();
  if (env.PRODUCT_MEDIA) {
    const object = await env.PRODUCT_MEDIA.get(id);
    if (!object) return new Response(null, { status: 404 });
    const headers = { 'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable', ETag: object.httpEtag };
    return object.httpEtag === ifNoneMatch ? new Response(null, { status: 304, headers }) : new Response(object.body, { headers });
  }
  if (!localDemo()) return new Response(null, { status: 404 });
  const [image] = await rows<{content_type: string; data: Buffer}>('SELECT content_type, data FROM local_media WHERE id = $1', [id]);
  return image ? new Response(new Uint8Array(image.data), { headers: { 'Content-Type': image.content_type, 'Cache-Control': 'public, max-age=3600' } }) : new Response(null, { status: 404 });
}
