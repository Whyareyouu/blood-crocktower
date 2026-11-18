import { Providers } from '@app/providers';
import type { Metadata } from 'next';
import { SkipLink } from '@shared/ui';
import '@app/styles/globals.css';

export const metadata: Metadata = {
  title: 'Кровь на часовой башне',
  description:
    'Многопользовательская игра во Вранском Лесу: три сценария, Городская площадь и закрытый Гримуар Рассказчика.',
};

const RootLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return (
    <html lang="ru">
      <body>
        <SkipLink />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
};

export default RootLayout;
