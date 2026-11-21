'use client';

import { UserRound } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, type ComponentProps } from 'react';
import { useAccount, useProfile } from '@features/authentication';
import { Button, Link } from '@shared/ui';

export const SiteHeader = () => {
  const pathname = usePathname();
  const { session, loading } = useAccount('login');
  const { profile } = useProfile(session?.user.id);

  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      document.getElementById('main-content')?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  const handleCatalogNavigation: NonNullable<ComponentProps<typeof Link>['onNavigate']> = (
    event,
  ) => {
    if (pathname !== '/' || !window.location.hash) return;
    event.preventDefault();
    window.location.assign('/');
  };

  return (
    <header className="border-0 border-b border-solid border-(--border) bg-background">
      <div className="mx-auto grid max-w-(--content-max-width) items-center gap-3 px-4 py-4 md:px-8 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <Link
          href="/"
          onNavigate={handleCatalogNavigation}
          className="flex items-center gap-3 justify-self-center font-heading lg:justify-self-start text-2xl leading-(--line-heading) text-foreground no-underline"
          aria-label="Кровь на часовой башне — каталог игр"
        >
          <svg
            viewBox="0 0 40 64"
            className="h-14 w-9 shrink-0 text-link"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10 62V30h20v32M6 30h28M12 25h16L20 5l-8 20ZM20 0v8M9 22h22M15 51h10M15 61V51M25 61V51" />
            <circle cx="20" cy="40" r="6" />
            <path d="M20 36v4h4" />
          </svg>
          <span>
            Кровь на
            <br />
            часовой башне
          </span>
        </Link>
        <nav aria-label="Основная навигация" className="flex flex-wrap justify-center gap-4">
          <Link
            href="/"
            onNavigate={handleCatalogNavigation}
            aria-current={pathname === '/' ? 'page' : undefined}
            className="inline-flex min-h-11 items-center border-0 border-b-2 border-solid border-transparent px-2 text-muted-foreground no-underline aria-[current=page]:border-ring aria-[current=page]:text-foreground"
          >
            Играть
          </Link>
          <Link
            href="/rules"
            aria-current={pathname === '/rules' ? 'page' : undefined}
            className="inline-flex min-h-11 items-center border-0 border-b-2 border-solid border-transparent px-2 text-muted-foreground no-underline aria-[current=page]:border-ring aria-[current=page]:text-foreground"
          >
            Правила
          </Link>
        </nav>
        <div className="flex min-w-0 flex-wrap items-center justify-center gap-3 lg:justify-end">
          <Button
            type="button"
            variant="outline"
            nativeButton={false}
            render={
              <Link
                href={session ? '/account' : '/login'}
                aria-current={pathname === (session ? '/account' : '/login') ? 'page' : undefined}
              />
            }
            className="text-foreground no-underline"
          >
            <UserRound className="size-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              {loading ? 'Аккаунт…' : (profile?.displayName ?? session?.user.login ?? 'Войти')}
            </span>
          </Button>
          {!session && !loading && (
            <Button
              type="button"
              variant="default"
              nativeButton={false}
              render={
                <Link
                  href="/register"
                  aria-current={pathname === '/register' ? 'page' : undefined}
                />
              }
              className="text-primary-foreground no-underline"
            >
              Регистрация
            </Button>
          )}
        </div>
      </div>
    </header>
  );
};
