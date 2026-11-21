import { abilityTypeLabels, type Role } from '@entities/role';
import { AccordionItem, AccordionTrigger, AccordionContent, Anchor, Text } from '@shared/ui';
import { editions, teams } from '../../lib/constants';

export const RoleCard = ({ role }: { role: Role }) => (
  <AccordionItem value={role.id}>
    <AccordionTrigger>
      <span className="min-w-0">
        <strong className="block">{role.nameRu}</strong>
        <span className="mt-1 block text-sm text-muted-foreground">
          {[role.nameEn, teams[role.team], abilityTypeLabels[role.abilityType]]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
    </AccordionTrigger>
    <AccordionContent>
      <Text>{role.abilityRu}</Text>
      <Text className="text-sm text-muted-foreground">
        {editions[role.edition]}
        {role.setup && ' · изменяет подготовку'}
      </Text>
      {!!role.exceptionsRu.length && (
        <ul className="space-y-2 ps-5">
          {role.exceptionsRu.map((exception) => (
            <li key={exception}>{exception}</li>
          ))}
        </ul>
      )}
      <Text className="text-sm text-muted-foreground">
        Первая ночь: {role.night.firstNight ?? 'нет действия'}; следующие ночи:{' '}
        {role.night.otherNight ?? 'нет действия'}.
      </Text>
      {!!role.reminders.length && (
        <Text>Метки: {role.reminders.map((reminder) => reminder.labelRu).join(', ')}.</Text>
      )}
      <Anchor href={role.source.url} target="_blank" rel="noreferrer">
        Первоисточник: {role.nameEn} ↗
      </Anchor>
    </AccordionContent>
  </AccordionItem>
);
