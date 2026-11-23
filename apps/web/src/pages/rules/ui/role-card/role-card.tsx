import { abilityTypeLabels, isRoleImplemented, type Role } from '@entities/role';
import { AccordionItem, AccordionTrigger, AccordionContent, Anchor, Text } from '@shared/ui';
import { editions, teams } from '../../lib/constants';
import { getRoleDescription } from '../../lib/role-description';

const adaptationLabels: Record<NonNullable<Role['adaptationLevel']>, string> = {
  A: 'Способность можно автоматизировать по формальным правилам.',
  B: 'Для автоматизации нужно определить правила выбора за ведущего.',
  C: 'Для автоматизации нужна адаптация способности.',
  D: 'Для этой способности нужен ведущий-человек.',
};

export const RoleCard = ({ role }: { role: Role }) => (
  <AccordionItem value={role.id}>
    <AccordionTrigger>
      <span className="min-w-0">
        <strong className="block">{role.nameRu}</strong>
        <span className="mt-1 block text-sm text-muted-foreground">
          {[
            role.nameEn,
            teams[role.team],
            abilityTypeLabels[role.abilityType],
            !isRoleImplemented(role) && 'Доступен только в справочнике',
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
    </AccordionTrigger>
    <AccordionContent>
      <Text className="whitespace-pre-line">{getRoleDescription(role)}</Text>
      <Text className="text-sm text-muted-foreground">
        {editions[role.edition]}
        {role.setup && ' · изменяет подготовку'}
      </Text>
      {role.adaptationLevel && (
        <Text className="text-sm text-muted-foreground">
          {adaptationLabels[role.adaptationLevel]}
        </Text>
      )}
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
