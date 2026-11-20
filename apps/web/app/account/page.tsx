import { Home } from '@pages/home';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Личный кабинет · Кровь на часовой башне' };

const Page = () => <Home account />;

export default Page;
