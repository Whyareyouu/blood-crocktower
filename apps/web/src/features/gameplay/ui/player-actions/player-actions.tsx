import { useRoleCatalog } from '@entities/role';
import type { GameView, Script } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Text,
} from '@shared/ui';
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
  night,
  disabled,
  error,
  send,
}: {
  view: GameView;
  userId: string;
  script: Script;
  night: boolean;
  disabled: boolean;
  error?: string;
  send: Send;
}) => {
  const { roleName } = useRoleCatalog();
  const [open, setOpen] = useClientState(false);

  const action = view.self?.nightAction;
  const ability = night ? action?.ability : view.self?.dayAbility;
  const timer = view.arbitration?.timer;
  const expiresAt = timer?.kind === 'night_turn' ? timer.expiresAt : undefined;
  const remaining = useDeadlineClock(expiresAt, view.arbitration?.serverTime, !!expiresAt);

  const unavailable = !ability || (!!expiresAt && remaining === 0);
  const allowClarification = !night && (ability === 'artist' || ability === 'gossip');
  const locked = disabled || (!!view.arbitration?.paused && !action && !allowClarification);
  const waitingForStoryteller = night && !view.arbitration;
  const structured = ability === 'artist' || ability === 'savant' || ability === 'gossip';
  const ordinary = ability === 'slayer' || ability === 'juggler' || ability === 'moonchild';
  const showStatement = view.arbitration && structured;

  const sendAbility: Send = (command) => send(command, () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        disabled={unavailable || locked}
        render={<Button type="button" variant={ability ? 'default' : 'outline'} />}
      >
        Использовать способность
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ability ? roleName(ability) : 'Способность недоступна'}</DialogTitle>
        </DialogHeader>
        {error && (
          <Text role="alert" className="m-0 text-destructive">
            {error}
          </Text>
        )}
        {unavailable ? (
          <Text role="status">{waitingForStoryteller ? 'Дождитесь хода.' : 'Ход завершён.'}</Text>
        ) : night && action ? (
          <NightAbility
            action={action}
            view={view}
            userId={userId}
            script={script}
            disabled={locked}
            send={sendAbility}
          />
        ) : showStatement ? (
          <StatementForm view={view} ability={ability} disabled={locked} send={sendAbility} />
        ) : ordinary || structured ? (
          <PublicAbilities view={view} ability={ability} disabled={locked} send={sendAbility} />
        ) : (
          <PublicReactions view={view} ability={ability} disabled={locked} send={sendAbility} />
        )}
      </DialogContent>
    </Dialog>
  );
};
