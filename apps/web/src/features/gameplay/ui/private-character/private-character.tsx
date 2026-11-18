import styles from './style.module.css';
import { Title } from '@shared/ui';
import { alignmentName, useRoleCatalog } from '@entities/role';
import type { GameSelf } from '@shared/api';
import { Text } from '@shared/ui';
import { InformationList } from '../information-list';

export const PrivateCharacter = ({
  self,
  name,
}: {
  self: GameSelf;
  name: (id?: string | undefined) => string;
}) => {
  const { roleDescription, roleName } = useRoleCatalog();

  return (
    <details className={styles['private-card']}>
      <summary className={styles.elementsummary}>Ваш персонаж и личная информация</summary>
      <Title as="h4" variant="subtitle">
        {roleName(self.role)} · {alignmentName(self.alignment)}
      </Title>
      <Text>{roleDescription(self.role)}</Text>
      {self.choice && (
        <Text>
          Последний отправленный выбор: {roleName(self.choice.role)};{' '}
          {self.choice.targets?.map(name).join(', ') || 'без целей'}.
        </Text>
      )}
      <InformationList information={self.information ?? []} name={name} />
    </details>
  );
};
