import { Providers } from '@app/providers';
import type { Metadata } from 'next';
import '@app/styles/globals.css';

export const metadata: Metadata = {
  title: 'Кровь на часовой башне',
  description: 'Веб-версия настольной игры. Подготовка проекта.',
};

const RootLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <html lang="ru">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
};

export default RootLayout;
