import { teams, useRoleCatalog } from '@entities/role';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  Card,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
  Title,
} from '@shared/ui';
import type { summarizeResults } from '../../lib/account-statistics';
import { scripts } from '../../lib/constants';

type Summary = ReturnType<typeof summarizeResults>;
type Results = Summary['played'];
type Group = { id: string; name: string; games: Results };

const scenarioDetails = {
  trouble_brewing: 'Первое знакомство',
  sects_and_violets: 'Информация и обман',
  bad_moon_rising: 'Жизнь и смерть',
  experimental: 'Экспериментальный сценарий',
};

const winRate = (games: number, wins: number) =>
  games ? `${Math.round((wins / games) * 100)}%` : '—';

const ResultsTable = ({
  label,
  nameColumn,
  groups,
  teamMarkers = false,
}: {
  label: string;
  nameColumn: string;
  groups: Group[];
  teamMarkers?: boolean;
}) => (
  <Table
    aria-label={label}
    className="border-collapse text-sm max-[700px]:text-xs [&_td]:px-2 [&_th]:px-2 max-[700px]:[&_td]:px-1 max-[700px]:[&_th]:px-1 [&_td:last-child]:pe-0 [&_th:first-child]:ps-0 [&_th:last-child]:pe-0"
  >
    <TableHeader>
      <TableRow className="border-0 border-b border-solid border-(--border) hover:bg-transparent">
        <TableHead scope="col" className="h-auto py-3 font-normal whitespace-normal">
          {nameColumn}
        </TableHead>
        <TableHead scope="col" className="h-auto py-3 text-end font-normal whitespace-normal">
          Партии
        </TableHead>
        <TableHead scope="col" className="h-auto py-3 text-end font-normal whitespace-normal">
          Победы
        </TableHead>
        <TableHead scope="col" className="h-auto py-3 text-end font-normal whitespace-normal">
          Доля побед
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {groups.map(({ id, name, games }) => {
        const wins = games.filter((entry) => entry.won).length;
        return (
          <TableRow
            key={id}
            className="border-0 border-b border-solid border-(--border) hover:bg-transparent"
          >
            <TableHead
              scope="row"
              className="h-auto py-3 font-normal whitespace-normal text-foreground"
            >
              {teamMarkers ? (
                <span
                  data-team={id}
                  className="flex items-center gap-2 sm:gap-3 data-[team=townsfolk]:text-(--good) data-[team=outsider]:text-(--good) data-[team=minion]:text-(--evil) data-[team=demon]:text-(--evil)"
                >
                  <span
                    aria-hidden="true"
                    className="size-2 shrink-0 rounded-full border-2 border-solid border-current data-[square=true]:rounded-none"
                    data-square={id === 'demon' || id === 'outsider'}
                  />
                  {name}
                </span>
              ) : (
                name
              )}
            </TableHead>
            <TableCell className="py-3 text-end tabular-nums">{games.length}</TableCell>
            <TableCell className="py-3 text-end tabular-nums">{wins}</TableCell>
            <TableCell className="py-3 text-end tabular-nums">
              {winRate(games.length, wins)}
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);

export const AccountBreakdown = ({
  summary: { played, wins, losses, percentage },
  script,
}: {
  summary: Summary;
  script: string;
}) => {
  const { allRoles } = useRoleCatalog();

  const roleTeams = new Map(allRoles.map(({ id, team }) => [id, team]));
  const teamGroups = Object.entries(teams)
    .filter(([id]) => id !== 'fabled')
    .map(([id, name]) => ({
      id,
      name,
      games: played.filter((entry) => roleTeams.get(entry.player.role) === id),
    }))
    .filter(({ id, games }) => id !== 'traveller' || games.length > 0);
  const scenarioGroups = Object.entries(scenarioDetails)
    .filter(([id]) => !script || script === id)
    .map(([id, detail]) => ({
      id,
      detail,
      name: scripts[id as keyof typeof scripts],
      games: played.filter((entry) => entry.room.script === id),
    }))
    .filter(({ id, games }) => id !== 'experimental' || games.length > 0);
  const roleGroups = allRoles
    .map((role) => ({
      id: role.id,
      name: role.nameRu,
      games: played.filter((entry) => entry.player.role === role.id),
    }))
    .filter(({ games }) => games.length > 0);

  return (
    <>
      <Card className="grid grid-cols-1 gap-6 p-4 min-[371px]:p-6 min-[701px]:grid-cols-[12.5rem_minmax(0,1fr)] min-[901px]:grid-cols-[16.25rem_minmax(0,1fr)] min-[901px]:gap-10 min-[901px]:p-8">
        <div className="flex flex-wrap items-center gap-5 max-[340px]:flex-col max-[340px]:text-center min-[701px]:flex-col min-[701px]:flex-nowrap min-[701px]:justify-center min-[701px]:border-0 min-[701px]:border-e min-[701px]:border-solid min-[701px]:border-(--border) min-[701px]:pe-6 min-[701px]:text-center min-[901px]:pe-10">
          <div className="relative grid aspect-square w-35 max-w-full shrink-0 place-items-center text-center min-[701px]:w-37.5 min-[901px]:w-45">
            <svg
              viewBox="0 0 160 160"
              className="absolute inset-0 size-full -rotate-90 fill-none"
              aria-hidden="true"
            >
              <circle cx="80" cy="80" r="70" className="stroke-(--border)" strokeWidth="5" />
              {percentage !== null && percentage > 0 && (
                <circle
                  cx="80"
                  cy="80"
                  r="70"
                  pathLength="100"
                  className="stroke-link"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={`${percentage} 100`}
                />
              )}
            </svg>
            <div className="flex flex-col items-center gap-1 px-5">
              <strong className="text-[length:var(--space-10)] leading-none font-semibold tabular-nums min-[901px]:text-[length:var(--space-2xl)]">
                {played.length}
              </strong>
              <span className="text-xs text-muted-foreground">сыграно партий</span>
            </div>
          </div>
          <Text className="m-0 min-w-0 flex-1 basis-16 text-sm text-muted-foreground max-[340px]:flex-none min-[701px]:flex-none">
            Завершённые партии
            <br className="hidden min-[701px]:inline" /> в роли игрока
          </Text>
        </div>
        <div className="min-w-0">
          <Title as="h2" className="text-[length:var(--text-management-title)]">
            Общая статистика
          </Title>
          <dl className="my-5 grid grid-cols-3 gap-2 text-muted-foreground min-[701px]:gap-4">
            <div>
              <dt className="text-xs min-[701px]:text-sm">Победы</dt>
              <dd className="m-0 mt-1 text-[1.875rem] leading-tight font-semibold text-(--result-victory) tabular-nums min-[701px]:text-[length:var(--space-9)]">
                {wins}
              </dd>
            </div>
            <div>
              <dt className="text-xs min-[701px]:text-sm">Поражения</dt>
              <dd className="m-0 mt-1 text-[1.875rem] leading-tight font-semibold tabular-nums min-[701px]:text-[length:var(--space-9)]">
                {losses}
              </dd>
            </div>
            <div>
              <dt className="text-xs min-[701px]:text-sm">Доля побед</dt>
              <dd className="m-0 mt-1 text-[1.875rem] leading-tight font-semibold tabular-nums min-[701px]:text-[length:var(--space-9)]">
                {winRate(played.length, wins)}
              </dd>
            </div>
          </dl>
          <ResultsTable
            label="Статистика по типам персонажей"
            nameColumn="Тип персонажа"
            groups={teamGroups}
            teamMarkers
          />
        </div>
      </Card>
      <section className="mt-8" aria-labelledby="account-scenarios">
        <Title
          as="h2"
          id="account-scenarios"
          className="mb-4 text-[length:var(--text-management-title)]"
        >
          По сценариям
        </Title>
        <div className="grid gap-4 min-[701px]:grid-cols-3">
          {scenarioGroups.map(({ id, detail, name, games }) => {
            const count = games.filter((entry) => entry.won).length;
            return (
              <Card key={id} className="gap-0 px-6 py-5">
                <Text className="m-0 mb-2 text-xs font-semibold tracking-widest text-link uppercase">
                  {detail}
                </Text>
                <Title
                  as="h3"
                  className="mb-2 text-[length:var(--text-lead)] leading-snug min-[701px]:mb-4 min-[701px]:min-h-[2.8em]"
                >
                  {name}
                </Title>
                <div className="flex flex-wrap items-baseline justify-between gap-2 tabular-nums">
                  <strong className="text-[length:var(--space-7)] font-semibold">
                    {winRate(games.length, count)}
                  </strong>
                  <span className="text-sm text-muted-foreground">Партий: {games.length}</span>
                </div>
                <Text className="m-0 mt-2 text-sm text-muted-foreground">
                  Победы: {count} · Поражения: {games.length - count}
                </Text>
              </Card>
            );
          })}
        </div>
      </section>
      <Card className="mt-5 px-6 py-0">
        <Accordion>
          <AccordionItem className="border-0">
            <AccordionTrigger className="min-h-16 px-0 font-normal">По персонажам</AccordionTrigger>
            <AccordionContent>
              <ResultsTable
                label="Статистика по персонажам"
                nameColumn="Персонаж"
                groups={roleGroups}
              />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Card>
    </>
  );
};
