import { CatalogProvider } from '@entities/role';
import { ArrowRight, Moon } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import { useClientState } from '@shared/model';
import {
  Button,
  Card,
  FieldLabel,
  Link,
  Select,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Text,
  Title,
} from '@shared/ui';
import { ProfileCard } from './profile-card';
import { AccountBreakdown } from './account-breakdown';
import { filterHistory } from '../../lib/filter-history';
import { scripts, modes } from '../../lib/constants';
import { HistoryEntry } from './history-entry';
import { useAccountHistory } from '../../model/use-account-history';
import { summarizeResults } from '../../lib/account-statistics';

const tabStyle =
  'min-h-13 rounded-xl border border-solid border-input data-active:border-foreground data-active:bg-foreground data-active:text-background hover:bg-card';
const filterLabel = 'font-normal text-sm text-muted-foreground';
const filterControl = 'min-h-12 bg-card ps-4 text-muted-foreground';

const gamePlural = new Intl.PluralRules('ru-RU');
const gameUnits = {
  one: 'партия',
  few: 'партии',
  many: 'партий',
  other: 'партий',
  zero: 'партий',
  two: 'партии',
};

const formatGameCount = (count: number) => `${count} ${gameUnits[gamePlural.select(count)]}`;

export const AccountView = ({
  onLogout,
  logoutPending,
}: {
  onLogout: () => Promise<void>;
  logoutPending: boolean;
}) => {
  const [script, setScript] = useClientState('');
  const [mode, setMode] = useClientState('');
  const [limit, setLimit] = useClientState(8);
  const [period, setPeriod] = useClientState('all');
  const { results, pending, error, retry: handleRetry } = useAccountHistory();
  const periodControl = useRef<HTMLSelectElement>(null);

  const entries = filterHistory(results, { script, mode, period });
  const playerEntries = entries.filter((entry) => entry.participation === 'player');
  const summary = summarizeResults(entries);
  const hasPlayerHistory = results.some((entry) => entry.participation === 'player');
  const hasFilters = !!(script || mode || period !== 'all');
  const hosted = results.filter((entry) => entry.participation === 'storyteller').length;
  const watched = results.filter((entry) => entry.participation === 'spectator').length;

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
    periodControl.current?.focus();
  };

  return (
    <section
      className="mx-auto grid w-full max-w-(--account-max-width) gap-6"
      aria-labelledby="account-title"
    >
      <Title as="h1" id="account-title" variant="main" size="lg" className="m-0 font-sans">
        Личный кабинет
      </Title>
      <ProfileCard />
      <Tabs defaultValue="stats" className="gap-6 min-[701px]:mt-2">
        <TabsList
          activateOnFocus
          aria-label="Разделы личного кабинета"
          className="grid grid-cols-2 gap-2 bg-transparent p-0 min-[701px]:gap-3"
        >
          <TabsTrigger value="stats" className={tabStyle}>
            Статистика
          </TabsTrigger>
          <TabsTrigger value="history" className={tabStyle}>
            История партий
          </TabsTrigger>
        </TabsList>
        <div
          role="group"
          aria-label="Фильтры статистики и истории"
          className="grid gap-3 min-[701px]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.15fr)] min-[701px]:gap-4"
        >
          <div className="grid gap-2">
            <FieldLabel htmlFor="account-period" className={filterLabel}>
              Период
            </FieldLabel>
            <Select
              id="account-period"
              className={filterControl}
              ref={periodControl}
              value={period}
              onChange={handlePeriod}
            >
              <option value="all">За всё время</option>
              <option value="month">Текущий месяц</option>
              <option value="week">Последние 7 дней</option>
            </Select>
          </div>
          <div className="grid gap-2">
            <FieldLabel htmlFor="account-script" className={filterLabel}>
              Сценарий
            </FieldLabel>
            <Select
              id="account-script"
              className={filterControl}
              value={script}
              onChange={handleScript}
            >
              <option value="">Все сценарии</option>
              {Object.entries(scripts).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-2">
            <FieldLabel htmlFor="account-mode" className={filterLabel}>
              Ведение
            </FieldLabel>
            <Select id="account-mode" className={filterControl} value={mode} onChange={handleMode}>
              <option value="">Любое ведение</option>
              {Object.entries(modes).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <Text role="status" className="sr-only">
          {!pending &&
            !error &&
            `Найдено партий игрока: ${playerEntries.length}. Доля побед: ${summary.percentage === null ? 'нет данных' : `${summary.percentage}%`}.`}
        </Text>
        {pending ? (
          <Card>
            <Text role="status" className="m-0">
              Загружаем историю партий…
            </Text>
          </Card>
        ) : error ? (
          <Card className="items-start">
            <Text role="alert" className="m-0">
              Не удалось загрузить историю. Повторите запрос.
            </Text>
            <Button type="button" variant="outline" onClick={handleRetry}>
              Повторить загрузку
            </Button>
          </Card>
        ) : (
          <>
            <TabsContent value="stats">
              {summary.played.length ? (
                <CatalogProvider>
                  <AccountBreakdown summary={summary} script={script} />
                </CatalogProvider>
              ) : (
                <Card className="items-center gap-4 px-6 py-12 text-center">
                  <Moon className="size-10 text-link" strokeWidth={1.5} aria-hidden="true" />
                  <Title as="h2" className="text-[length:var(--text-management-title)]">
                    {hasPlayerHistory && hasFilters
                      ? 'Партий по этим фильтрам нет'
                      : 'Ваша история только начинается'}
                  </Title>
                  {hasPlayerHistory && hasFilters ? (
                    <>
                      <Text className="m-0 text-muted-foreground">
                        Выберите другие условия или сбросьте фильтры.
                      </Text>
                      <Button type="button" size="lg" variant="outline" onClick={handleReset}>
                        Сбросить фильтры
                      </Button>
                    </>
                  ) : (
                    <>
                      <Text className="m-0 text-muted-foreground">
                        Сыграно партий: 0 · Доля побед: —<br />
                        Завершите первую партию, и здесь появится статистика.
                      </Text>
                      <Button
                        type="button"
                        size="lg"
                        variant="default"
                        nativeButton={false}
                        render={<Link href="/" className="no-underline" />}
                      >
                        Найти игру <ArrowRight aria-hidden="true" />
                      </Button>
                    </>
                  )}
                </Card>
              )}
              <Text className="my-5 max-w-(--text-measure) text-sm text-muted-foreground">
                Результат определяется итоговой стороной после завершения партии, даже если вы
                погибли или вышли после гибели.
              </Text>
              <div className="flex flex-wrap gap-x-6 gap-y-2 border-0 border-t border-solid border-(--border) pt-5 text-sm max-[700px]:flex-col">
                <span>Другое участие</span>
                <span>
                  Ведение <strong className="ms-2 font-medium">{formatGameCount(hosted)}</strong>
                </span>
                <span>
                  Наблюдение{' '}
                  <strong className="ms-2 font-medium">{formatGameCount(watched)}</strong>
                </span>
                <span className="text-muted-foreground">За всё время · вне статистики игрока</span>
              </div>
            </TabsContent>
            <TabsContent value="history">
              <Card className="gap-0 p-4 min-[371px]:p-6">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2">
                  <Title as="h2" className="text-[length:var(--text-management-title)]">
                    История партий
                  </Title>
                  <span className="text-sm text-muted-foreground">
                    Показано {Math.min(limit, playerEntries.length)} из {playerEntries.length}
                  </span>
                </div>
                <Text className="m-0 mb-4 text-sm text-muted-foreground">
                  Только завершённые партии в роли игрока.
                </Text>
                {playerEntries.length ? (
                  <CatalogProvider>
                    {playerEntries.slice(0, limit).map((entry) => (
                      <HistoryEntry key={entry.room.id} {...entry} />
                    ))}
                    {playerEntries.length > limit && (
                      <Button
                        type="button"
                        size="lg"
                        variant="outline"
                        onClick={handleMore}
                        className="mx-auto mt-4"
                      >
                        Показать ещё
                      </Button>
                    )}
                  </CatalogProvider>
                ) : (
                  <div className="flex flex-col items-center gap-4 px-2 py-10 text-center">
                    <Title as="h3" variant="subsection" className="m-0">
                      Партий не найдено
                    </Title>
                    <Text className="m-0 text-muted-foreground">
                      {hasPlayerHistory
                        ? 'Сбросьте фильтры, чтобы увидеть всю историю.'
                        : 'Завершите первую партию, и она появится в истории.'}
                    </Text>
                    {hasPlayerHistory && hasFilters && (
                      <Button type="button" size="lg" variant="outline" onClick={handleReset}>
                        Сбросить фильтры
                      </Button>
                    )}
                    <Link href="/">Найти игру →</Link>
                  </div>
                )}
              </Card>
            </TabsContent>
          </>
        )}
      </Tabs>
      <footer className="flex justify-end">
        <Button
          type="button"
          variant="ghost"
          onClick={onLogout}
          loading={logoutPending}
          className="text-muted-foreground"
        >
          {logoutPending ? 'Выходим…' : 'Выйти из аккаунта'}
        </Button>
      </footer>
    </section>
  );
};
