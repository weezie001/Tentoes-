import { servePhoto } from '@/lib/media';
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return servePhoto((await context.params).id, request.headers.get('if-none-match'));
}
