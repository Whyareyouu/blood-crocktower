import { Home } from '@pages/home';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Вход · Кровь на часовой башне' };

export const dynamic = 'force-dynamic';

const Page = async ({ searchParams }: PageProps<'/login'>) => {
  const { invite } = await searchParams;
  const roomId =
    typeof invite === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(invite) ? invite : undefined;
  return <Home mode="login" invite={roomId} />;
};

export default Page;
