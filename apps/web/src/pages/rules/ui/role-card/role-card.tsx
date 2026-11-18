import styles from './style.module.css';
import type { Role } from '@entities/role';
import { Anchor, Text } from '@shared/ui';
import { editions, teams } from '../../lib/constants';

export const RoleCard = ({ role }: { role: Role }) => {
  return (
    <details>
      <summary className={styles.elementsummary}>
        {role.nameRu} · {role.nameEn} · {teams[role.team]}
      </summary>
      <Text>{role.abilityRu}</Text>
      <Text>
        {editions[role.edition]}
        {role.setup && ' · изменяет подготовку'}
      </Text>
      {role.exceptionsRu.length > 0 && (
        <ul>
          {role.exceptionsRu.map((exception) => (
            <li key={exception}>{exception}</li>
          ))}
        </ul>
      )}
      <Text>
        Первая ночь: {role.night.firstNight ?? 'нет действия'}; следующие ночи:{' '}
        {role.night.otherNight ?? 'нет действия'}.
      </Text>
      {role.reminders.length > 0 && (
        <Text>Метки: {role.reminders.map((reminder) => reminder.labelRu).join(', ')}.</Text>
      )}
      <Text>
        <Anchor href={role.source.url} target="_blank" rel="noreferrer">
          Первоисточник: {role.nameEn}
        </Anchor>
      </Text>
    </details>
  );
};
