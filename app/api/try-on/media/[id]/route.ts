import { serveTryOnMedia } from '@/lib/tryon-jobs';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Props) {
  const url = new URL(request.url);
  return serveTryOnMedia(
    (await params).id,
    url.searchParams.get('exp'),
    url.searchParams.get('t')
  );
}
