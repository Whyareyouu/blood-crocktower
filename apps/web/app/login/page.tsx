import { Home, parseRoomInvite } from '@pages/home';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Вход · Кровь на часовой башне' };

export const dynamic = 'force-dynamic';

const Page = async ({ searchParams }: PageProps<'/login'>) => {
  const { invite } = await searchParams;
  return <Home mode="login" invite={parseRoomInvite(invite)} />;
};

export default Page;
