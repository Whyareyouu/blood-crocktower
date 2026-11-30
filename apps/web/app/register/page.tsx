import { Home, parseRoomInvite } from '@pages/home';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Регистрация · Кровь на часовой башне' };

export const dynamic = 'force-dynamic';

const Page = async ({ searchParams }: PageProps<'/register'>) => {
  const { invite } = await searchParams;
  return <Home mode="register" invite={parseRoomInvite(invite)} />;
};

export default Page;
