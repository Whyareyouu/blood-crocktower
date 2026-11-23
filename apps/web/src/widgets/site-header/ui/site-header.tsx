'use client';

import { UserRound } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, type ComponentProps } from 'react';
import { useAccount, useProfile } from '@features/authentication';
import { Avatar, AvatarFallback, AvatarImage, Button, ClocktowerIcon, Link } from '@shared/ui';

export const SiteHeader = () => {
  const pathname = usePathname();
  const { session, loading } = useAccount('login');
  const { profile } = useProfile(session?.user.id);

  const compact = pathname === '/account' && !!session;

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
      <div
        className={
          compact
            ? 'flex min-h-18 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 min-[371px]:gap-x-5 min-[371px]:px-5 min-[761px]:min-h-21 min-[761px]:gap-x-16 min-[761px]:px-8 min-[1251px]:px-16'
            : 'mx-auto grid max-w-(--content-max-width) items-center gap-3 px-4 py-4 md:px-8 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] [body:has([data-active-game])_&]:max-w-(--game-max-width) md:[body:has([data-active-game])_&]:px-10'
        }
      >
        <Link
          href="/"
          onNavigate={handleCatalogNavigation}
          className={
            compact
              ? 'flex items-center gap-2 font-heading text-sm leading-none text-foreground no-underline min-[761px]:gap-4 min-[761px]:text-[length:var(--text-management-title)]'
              : 'flex items-center gap-3 justify-self-center font-heading lg:justify-self-start text-2xl leading-(--line-heading) text-foreground no-underline'
          }
          aria-label="Кровь на часовой башне — каталог игр"
        >
          <ClocktowerIcon
            className={
              compact
                ? 'h-10 w-6 shrink-0 min-[761px]:h-14 min-[761px]:w-9'
                : 'h-14 w-9 shrink-0 text-link'
            }
          />
          <span className={compact ? 'hidden min-[371px]:inline' : undefined}>
            Кровь на
            <br />
            часовой башне
          </span>
        </Link>
        <nav
          aria-label="Основная навигация"
          className={
            compact
              ? 'flex flex-wrap gap-x-4 min-[761px]:gap-x-10'
              : 'flex flex-wrap justify-center gap-4'
          }
        >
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
        {compact ? (
          <Link
            href="/account"
            aria-current="page"
            aria-label="Личный кабинет"
            className="ms-auto rounded-full no-underline"
          >
            <Avatar className="size-11 border border-solid border-input">
              {profile?.avatarUrl && <AvatarImage src={profile.avatarUrl} alt="" />}
              <AvatarFallback className="bg-(--profile-avatar-surface) text-link">
                {Array.from(profile?.displayName ?? session.user.login)[0]?.toLocaleUpperCase(
                  'ru-RU',
                )}
              </AvatarFallback>
            </Avatar>
          </Link>
        ) : (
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
        )}
      </div>
    </header>
  );
};
