import type { GamePublicEvent, GamePublicPlayer } from '@shared/api';
import { useRoleCatalog } from '@entities/role';
import { Text } from '@shared/ui';
import { eventText } from '../../lib/helpers';
import styles from './style.module.css';

export const PublicHistory = ({
  history,
  players,
  expanded,
}: {
  history: GamePublicEvent[];
  players: GamePublicPlayer[];
  expanded: boolean;
}) => {
  const { roleName } = useRoleCatalog();

  const name = (id?: string) => players.find((p) => p.id === id)?.name ?? '—';

  return (
    <details className={styles.root} open={expanded}>
      <summary>Публичная история партии ({history.length})</summary>
      <div className={styles.history} tabIndex={0} role="region" aria-label="Публичные события">
        {history.length ? (
          <ol>
            {history.map((event, index) => (
              <li key={index}>
                <span className={styles.day}>День {event.day}</span>
                <span>{eventText(event, name, roleName)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <Text>Публичных событий пока нет.</Text>
        )}
      </div>
    </details>
  );
};
