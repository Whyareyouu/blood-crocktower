import Image from 'next/image';
import { ProfileEditor, useProfile } from '@features/authentication';
import { Button, Card, Text, Title } from '@shared/ui';
import { useLobbyContext } from '../../model/context';

export const ProfileCard = ({
  onLogout,
  logoutPending,
}: {
  onLogout: () => Promise<void>;
  logoutPending: boolean;
}) => {
  const { session } = useLobbyContext();
  const { profile, isPending, error, retry } = useProfile(session.user.id);

  return (
    <Card className="flex-row flex-wrap items-center gap-6 md:p-8" aria-busy={isPending}>
      {profile?.avatarUrl ? (
        <Image
          src={profile.avatarUrl}
          width={96}
          height={96}
          unoptimized
          className="size-24 rounded-full object-cover"
          alt=""
        />
      ) : (
        <span
          className="grid size-24 shrink-0 place-items-center rounded-full bg-secondary font-heading text-2xl"
          aria-hidden="true"
        >
          {(profile?.displayName ?? session.user.login).slice(0, 1).toLocaleUpperCase('ru')}
        </span>
      )}
      <div className="min-w-0 grow">
        <Title as="h2" id="profile-title">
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
              <Text className="mb-0 whitespace-pre-wrap text-muted-foreground">
                {profile.description || 'Житель Вранского Леса'}
              </Text>
              <Text className="text-sm text-muted-foreground">
                В городе с{' '}
                <time dateTime={profile.createdAt}>
                  {new Intl.DateTimeFormat('ru-RU', {
                    dateStyle: 'long',
                    timeZone: 'Europe/Moscow',
                  }).format(new Date(profile.createdAt))}
                </time>
              </Text>
            </>
          )
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        {profile && <ProfileEditor profile={profile} />}
        <Button type="button" variant="ghost" onClick={onLogout} loading={logoutPending}>
          {logoutPending ? 'Выходим…' : 'Выйти из аккаунта'}
        </Button>
      </div>
    </Card>
  );
};
