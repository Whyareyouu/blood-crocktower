import { Home, parseRoomInvite } from '@pages/home';

export const dynamic = 'force-dynamic';

const Page = async ({ searchParams }: PageProps<'/'>) => {
  const { invite } = await searchParams;
  return <Home invite={parseRoomInvite(invite)} />;
};

export default Page;
