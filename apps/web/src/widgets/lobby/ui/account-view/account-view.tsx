import { CatalogProvider } from '@entities/role';
import { ProfileCard } from './profile-card';
import { AccountBreakdown } from './account-breakdown';
import { filterHistory } from '../../lib/filter-history';
import { useClientState } from '@shared/model';
import {
  Button,
  Card,
  Link,
  Select,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Text,
  Title,
} from '@shared/ui';
import type { ChangeEvent } from 'react';
import { scripts, modes } from '../../lib/constants';
import { HistoryEntry } from './history-entry';
import { useAccountHistory } from '../../model/use-account-history';
import { summarizeResults } from '../../lib/account-statistics';

export const AccountView = ({
  onLogout,
  logoutPending,
}: {
  onLogout: () => Promise<void>;
  logoutPending: boolean;
}) => {
  const [tab, setTab] = useClientState('stats');
  const [script, setScript] = useClientState('');
  const [mode, setMode] = useClientState('');
  const [limit, setLimit] = useClientState(8);
  const [period, setPeriod] = useClientState('all');
  const { results, pending, error, retry: handleRetry } = useAccountHistory();

  const entries = filterHistory(results, { script, mode, period });
  const playerEntries = entries.filter((entry) => entry.participation === 'player');
  const { played, wins, losses, percentage } = summarizeResults(entries);
  const statistics = [
    ['Партий сыграно', played.length],
    ['Побед', wins],
    ['Поражений', losses],
    ['Доля побед', percentage === null ? '—' : `${percentage}%`],
  ];

  const handleTab = (value: unknown) => setTab(String(value));

  const handleScript = (event: ChangeEvent<HTMLSelectElement>) => {
    setScript(event.target.value);
    setLimit(8);
  };

  const handleMode = (event: ChangeEvent<HTMLSelectElement>) => {
    setMode(event.target.value);
    setLimit(8);
  };

  const handlePeriod = (event: ChangeEvent<HTMLSelectElement>) => {
    setPeriod(event.target.value);
    setLimit(8);
  };

  const handleMore = () => {
    const nextId = playerEntries[limit]?.room.id;
    setLimit((value) => value + 8);
    requestAnimationFrame(() => {
      if (nextId) document.getElementById(`history-${nextId}`)?.focus();
    });
  };

  const handleReset = () => {
    setPeriod('all');
    setScript('');
    setMode('');
    setLimit(8);
  };

  return (
    <section className="grid gap-8" aria-labelledby="profile-title">
      <Title as="h1" variant="main" className="m-0">
        Личный кабинет
      </Title>
      <ProfileCard onLogout={onLogout} logoutPending={logoutPending} />
      <Tabs value={tab} onValueChange={handleTab}>
        <TabsList variant="line" aria-label="Разделы личного кабинета">
          <TabsTrigger value="stats">Статистика</TabsTrigger>
          <TabsTrigger value="history">История партий</TabsTrigger>
        </TabsList>
        <div className="my-6 grid gap-4 sm:grid-cols-3">
          <label className="grid gap-2">
            Период
            <Select value={period} onChange={handlePeriod}>
              <option value="all">За всё время</option>
              <option value="month">Текущий месяц</option>
              <option value="week">Последние 7 дней</option>
            </Select>
          </label>
          <label className="grid gap-2">
            Сценарий
            <Select value={script} onChange={handleScript}>
              <option value="">Все сценарии</option>
              {Object.entries(scripts).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
          <label className="grid gap-2">
            Ведение
            <Select value={mode} onChange={handleMode}>
              <option value="">Любое</option>
              {Object.entries(modes).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          </label>
        </div>
        <Text role="status" className="sr-only">
          {pending
            ? 'Загружаем историю'
            : error
              ? 'История недоступна'
              : `Найдено партий игрока: ${playerEntries.length}`}
        </Text>
        {pending ? (
          <Text role="status">Загружаем историю партий…</Text>
        ) : error ? (
          <Card>
            <Text role="alert">Не удалось загрузить историю. Повторите запрос.</Text>
            <Button type="button" variant="outline" onClick={handleRetry}>
              Повторить загрузку
            </Button>
          </Card>
        ) : (
          <>
            <TabsContent value="stats" className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {statistics.map(([label, value]) => (
                  <Card key={label} className="gap-2">
                    <Text className="m-0 text-sm text-muted-foreground">{label}</Text>
                    <Text className="m-0 font-heading text-[length:var(--text-xl)] tabular-nums">
                      {value}
                    </Text>
                  </Card>
                ))}
              </div>
              {!played.length ? (
                <Card>
                  <Title as="h2">Здесь начнётся ваша история</Title>
                  <Text className="m-0 text-muted-foreground">
                    В этой выборке пока нет завершённых партий игрока.
                  </Text>
                  <div className="flex flex-wrap gap-4">
                    <Link href="/">Найти игру</Link>
                    <Button type="button" variant="ghost" onClick={handleReset}>
                      Сбросить фильтры
                    </Button>
                  </div>
                </Card>
              ) : (
                <CatalogProvider>
                  <AccountBreakdown played={played} />
                </CatalogProvider>
              )}
              <Text className="text-sm text-muted-foreground">
                Учитываются завершённые партии, в которых вы получили роль. Результат определяется
                вашей итоговой стороной. Партии Рассказчика в показатели игрока не входят.
              </Text>
            </TabsContent>
            <TabsContent value="history" className="space-y-4">
              <CatalogProvider>
                {playerEntries.length ? (
                  playerEntries
                    .slice(0, limit)
                    .map((entry) => <HistoryEntry key={entry.room.id} {...entry} />)
                ) : (
                  <Card>
                    <Text>
                      В истории пока нет партий. Измените фильтры или присоединитесь к игре.
                    </Text>
                    <Link href="/">Найти игру</Link>
                  </Card>
                )}
                {playerEntries.length > limit && (
                  <Button type="button" variant="outline" onClick={handleMore}>
                    Показать ещё
                  </Button>
                )}
              </CatalogProvider>
            </TabsContent>
          </>
        )}
      </Tabs>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <Title as="h2" variant="subsection">
            Проведено партий за всё время
          </Title>
          <Text className="m-0 text-2xl tabular-nums">
            {pending || error
              ? '—'
              : results.filter((entry) => entry.participation === 'storyteller').length}
          </Text>
        </Card>
        <Card>
          <Title as="h2" variant="subsection">
            Просмотрено партий за всё время
          </Title>
          <Text className="m-0 text-2xl tabular-nums">
            {pending || error
              ? '—'
              : results.filter((entry) => entry.participation === 'spectator').length}
          </Text>
        </Card>
      </div>
    </section>
  );
};
