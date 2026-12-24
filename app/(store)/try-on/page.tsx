import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ piece?: string }> };

export default async function TryOnRedirectPage({ searchParams }: Props) {
  const { piece } = await searchParams;
  if (piece && /^[a-z0-9-]+$/i.test(piece)) {
    redirect('/shop/' + encodeURIComponent(piece) + '?tryon=1#try-on');
  }
  redirect('/shop');
}
