import { ProfileEditor, useProfile } from '@features/authentication';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Card,
  ClocktowerIcon,
  Text,
  Title,
} from '@shared/ui';
import { Moon } from 'lucide-react';
import { useLobbyContext } from '../../model/context';

export const ProfileCard = () => {
  const { session } = useLobbyContext();
  const { profile, isPending, error, retry } = useProfile(session.user.id);

  return (
    <Card
      className="relative isolate flex-col items-start gap-3 bg-linear-[110deg,var(--surface-selected),var(--surface)] p-5 min-[371px]:flex-row min-[371px]:gap-4 min-[371px]:p-6 min-[701px]:items-center min-[701px]:gap-6 min-[701px]:p-8"
      aria-busy={isPending}
    >
      <Avatar className="size-16 border border-solid border-input min-[701px]:size-24">
        {profile?.avatarUrl && <AvatarImage src={profile.avatarUrl} alt="" />}
        <AvatarFallback className="bg-(--profile-avatar-surface) text-link">
          <Moon className="size-8 min-[701px]:size-11" strokeWidth={1.5} aria-hidden="true" />
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 grow">
        <Text className="m-0 mb-1 pe-10 text-xs font-semibold tracking-widest text-link uppercase">
          Профиль игрока
        </Text>
        <Title
          as="h2"
          className="mb-2 leading-snug min-[371px]:pe-10 min-[701px]:text-[length:var(--space-xl)]"
        >
          {profile?.displayName ?? session.user.login}
        </Title>
        {isPending ? (
          <Text role="status">Загружаем профиль…</Text>
        ) : error ? (
          <>
            <Text role="alert" className="text-destructive">
              Не удалось загрузить профиль. Повторите запрос.
            </Text>
            <Button type="button" variant="outline" onClick={retry}>
              Повторить загрузку профиля
            </Button>
          </>
        ) : (
          profile && (
            <>
              {profile.description && (
                <Text className="m-0 whitespace-pre-wrap text-foreground max-[700px]:text-sm">
                  {profile.description}
                </Text>
              )}
              <Text className="m-0 mt-3 text-xs text-muted-foreground">
                В городе с{' '}
                <time dateTime={profile.createdAt}>
                  {new Intl.DateTimeFormat('ru-RU', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    timeZone: 'Europe/Moscow',
                  })
                    .format(new Date(profile.createdAt))
                    .replace(/\sг\.$/, '')}
                </time>
              </Text>
            </>
          )
        )}
      </div>
      {profile && <ProfileEditor profile={profile} />}
      <ClocktowerIcon
        className="pointer-events-none absolute end-22.5 bottom-0 -z-10 hidden h-35 w-20 text-(--border) opacity-60 min-[701px]:block"
        aria-hidden="true"
      />
    </Card>
  );
};
