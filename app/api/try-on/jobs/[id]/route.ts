import { apiError, sameOrigin } from '@/lib/http';
import { getTryOnJob, markTryOnBagConversion } from '@/lib/tryon-jobs';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Props) {
  try {
    const job = await getTryOnJob((await params).id);
    return Response.json({ job }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request, { params }: Props) {
  try {
    sameOrigin(request);
    await markTryOnBagConversion((await params).id);
    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return apiError(error);
  }
}
