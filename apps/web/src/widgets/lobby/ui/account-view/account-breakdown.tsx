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
  Title,
} from '@shared/ui';
import type { summarizeResults } from '../../lib/account-statistics';
import { scripts } from '../../lib/constants';

type Results = ReturnType<typeof summarizeResults>['played'];

const ResultsTable = ({
  label,
  nameColumn,
  groups,
}: {
  label: string;
  nameColumn: string;
  groups: { id: string; name: string; games: Results }[];
}) => (
  <Table aria-label={label}>
    <TableHeader>
      <TableRow>
        <TableHead scope="col">{nameColumn}</TableHead>
        <TableHead scope="col" className="text-end">
          Побед / партий
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {groups.map(({ id, name, games }) => (
        <TableRow key={id}>
          <TableHead scope="row" className="whitespace-normal text-foreground">
            {name}
          </TableHead>
          <TableCell className="text-end text-muted-foreground tabular-nums">
            {games.filter((entry) => entry.won).length} / {games.length}
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export const AccountBreakdown = ({ played }: { played: Results }) => {
  const { allRoles } = useRoleCatalog();

  const teamGroups = Object.entries(teams)
    .filter(([id]) => id !== 'fabled')
    .map(([id, name]) => ({
      id,
      name,
      games: played.filter((entry) => allRoles.find((role) => role.id === entry.role)?.team === id),
    }));
  const scriptGroups = Object.entries(scripts).map(([id, name]) => ({
    id,
    name,
    games: played.filter((entry) => entry.room.script === id),
  }));
  const roleGroups = allRoles
    .map((role) => ({
      id: role.id,
      name: role.nameRu,
      games: played.filter((entry) => entry.role === role.id),
    }))
    .filter(({ games }) => games.length > 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <Title as="h2">Типы персонажей</Title>
          <ResultsTable label="Типы персонажей" nameColumn="Тип" groups={teamGroups} />
        </Card>
        <Card>
          <Title as="h2">Сценарии</Title>
          <ResultsTable label="Сценарии" nameColumn="Сценарий" groups={scriptGroups} />
        </Card>
      </div>
      <Card>
        <Accordion>
          <AccordionItem>
            <AccordionTrigger>Статистика по персонажам</AccordionTrigger>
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
    </div>
  );
};
