import { teams, useRoleCatalog } from '@entities/role';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  Card,
  Text,
  Title,
} from '@shared/ui';
import type { summarizeResults } from '../../lib/account-statistics';
import { scripts } from '../../lib/constants';

export const AccountBreakdown = ({
  played,
}: {
  played: ReturnType<typeof summarizeResults>['played'];
}) => {
  const { allRoles } = useRoleCatalog();

  const roleEntries = allRoles.filter((role) => played.some((entry) => entry.role === role.id));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <Title as="h2">Типы персонажей</Title>
          <ul className="m-0 list-none space-y-4 p-0">
            {Object.entries(teams)
              .filter(([team]) => team !== 'fabled')
              .map(([team, label]) => {
                const games = played.filter(
                  (entry) => allRoles.find((role) => role.id === entry.role)?.team === team,
                );
                return (
                  <li key={team} className="flex flex-wrap justify-between gap-3">
                    <span>{label}</span>
                    <span className="text-muted-foreground tabular-nums">
                      Побед: {games.filter((entry) => entry.won).length} / {games.length}
                    </span>
                  </li>
                );
              })}
          </ul>
        </Card>
        <Card>
          <Title as="h2">Сценарии</Title>
          <ul className="m-0 list-none space-y-4 p-0">
            {Object.entries(scripts).map(([script, label]) => {
              const games = played.filter((entry) => entry.room.script === script);
              return (
                <li key={script} className="flex flex-wrap justify-between gap-3">
                  <span>{label}</span>
                  <span className="text-muted-foreground tabular-nums">
                    Побед: {games.filter((entry) => entry.won).length} / {games.length}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
      <Card>
        <Accordion>
          <AccordionItem>
            <AccordionTrigger>Статистика по персонажам</AccordionTrigger>
            <AccordionContent>
              <ul className="m-0 list-none space-y-4 p-0">
                {roleEntries.map((role) => {
                  const games = played.filter((entry) => entry.role === role.id);
                  return (
                    <li key={role.id} className="flex flex-wrap justify-between gap-3">
                      <span>{role.nameRu}</span>
                      <Text className="m-0 text-muted-foreground tabular-nums">
                        Побед: {games.filter((entry) => entry.won).length} / {games.length}
                      </Text>
                    </li>
                  );
                })}
              </ul>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Card>
    </div>
  );
};
