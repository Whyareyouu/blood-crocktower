import { useRoleCatalog } from '@entities/role';
import type { GameView, Script } from '@shared/api';
import { Text, Title } from '@shared/ui';
import type { Send } from '../../model/types';
import {
  NightAbility,
  PublicReactions,
  StatementForm,
  useDeadlineClock,
} from '../../program-storyteller';
import { PublicAbilities } from '../public-abilities';

export const PlayerActions = ({
  view,
  userId,
  script,
  disabled,
  error,
  send,
}: {
  view: GameView;
  userId: string;
  script: Script;
  disabled: boolean;
  error?: string;
  send: Send;
}) => {
  const { roleName } = useRoleCatalog();

  const night = view.phase === 'night' || view.phase === 'first_night';
  const action = view.self?.nightAction;
  const ability = night ? action?.ability : view.self?.dayAbility;
  const timer = view.arbitration?.timer;
  const expiresAt = timer?.kind === 'night_turn' ? timer.expiresAt : undefined;
  const remaining = useDeadlineClock(expiresAt, view.arbitration?.serverTime, !!expiresAt);

  if (!ability || (expiresAt && remaining === 0)) return null;

  const allowClarification = !night && (ability === 'artist' || ability === 'gossip');
  const locked = disabled || (!!view.arbitration?.paused && !action && !allowClarification);
  const structured = ability === 'artist' || ability === 'savant' || ability === 'gossip';
  const ordinary = ability === 'slayer' || ability === 'juggler' || ability === 'moonchild';
  const showStatement = view.arbitration && structured;

  return (
    <section className="grid min-w-0 gap-4" aria-label="Действие способности">
      {ability !== view.self?.role && (
        <Title as="h3" variant="subtitle" className="m-0">
          {roleName(ability)}
        </Title>
      )}
      {error && (
        <Text role="alert" className="m-0 text-destructive">
          {error}
        </Text>
      )}
      {night && action ? (
        <NightAbility
          action={action}
          view={view}
          userId={userId}
          script={script}
          disabled={locked}
          send={send}
        />
      ) : showStatement ? (
        <StatementForm view={view} ability={ability} disabled={locked} send={send} />
      ) : ordinary || structured ? (
        <PublicAbilities view={view} ability={ability} disabled={locked} send={send} />
      ) : (
        <PublicReactions view={view} ability={ability} disabled={locked} send={send} />
      )}
    </section>
  );
};
