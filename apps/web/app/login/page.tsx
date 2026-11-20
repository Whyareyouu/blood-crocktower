import { Home } from '@pages/home';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Вход · Кровь на часовой башне' };

export const dynamic = 'force-dynamic';

const Page = () => <Home mode="login" />;

export default Page;
