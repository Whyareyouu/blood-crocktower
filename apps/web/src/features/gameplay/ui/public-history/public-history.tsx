import type { GamePublicEvent, GamePublicPlayer } from '@shared/api';
import { useRoleCatalog } from '@entities/role';
import { Text } from '@shared/ui';
import { eventText } from '../../lib/helpers';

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
    <details
      className={
        'min-w-0 py-3 [&_summary]:min-h-11 [&_summary]:cursor-pointer [&_summary]:text-link'
      }
      open={expanded}
    >
      <summary>Публичная история партии ({history.length})</summary>
      <div
        className={'max-h-96 overflow-y-auto overscroll-contain [&_ol]:ps-6 [&_li]:py-2'}
        tabIndex={0}
        role="region"
        aria-label="Публичные события"
      >
        {history.length ? (
          <ol>
            {history.map((event, index) => (
              <li key={index}>
                <span className={'block text-sm text-muted-foreground'}>День {event.day}</span>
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
