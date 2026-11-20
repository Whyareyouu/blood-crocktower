import { Home } from '@pages/home';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Регистрация · Кровь на часовой башне' };

export const dynamic = 'force-dynamic';

const Page = () => <Home mode="register" />;

export default Page;
