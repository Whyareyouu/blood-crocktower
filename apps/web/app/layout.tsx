import { Providers } from '@app/providers';
import { cormorant, golos } from '@app/fonts';
import type { Metadata } from 'next';
import { SkipLink } from '@shared/ui';
import { SiteHeader } from '@widgets/site-header';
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
    <html lang="ru" className={`${golos.variable} ${cormorant.variable}`}>
      <body>
        <SkipLink />
        <Providers>
          <SiteHeader />
          {children}
        </Providers>
      </body>
    </html>
  );
};

export default RootLayout;
