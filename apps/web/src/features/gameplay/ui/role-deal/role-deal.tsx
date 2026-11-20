import { TowerControl } from 'lucide-react';
import type { GameView } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Text,
} from '@shared/ui';
import type { Send } from '../../model/types';
import { RoleReveal } from '../private-character/role-reveal';

const DealCard = ({
  index,
  taken,
  disabled,
  onTake,
}: {
  index: number;
  taken: boolean;
  disabled: boolean;
  onTake: (index: number) => void;
}) => {
  const handleTake = () => onTake(index);

  return (
    <div className="aspect-[4/5] min-h-16" aria-hidden={taken || undefined}>
      {!taken && (
        <Button
          type="button"
          variant="outline"
          className="relative grid size-full content-center justify-items-center gap-1 rounded-lg border-(--control-border) bg-secondary p-1 text-link after:pointer-events-none after:absolute after:inset-1 after:rounded-sm after:border after:border-(--border) hover:border-ring hover:bg-accent disabled:opacity-80"
          disabled={disabled}
          onClick={handleTake}
          aria-label={`Взять карту №${index + 1}`}
        >
          <TowerControl className="size-6 sm:size-9" strokeWidth={1.5} aria-hidden="true" />
          <span className="text-xs tabular-nums" aria-hidden="true">
            {index + 1}
          </span>
        </Button>
      )}
    </div>
  );
};

export const RoleDeal = ({
  view,
  userId,
  send,
  disabled,
  error,
}: {
  view: GameView;
  userId: string;
  send: Send;
  disabled: boolean;
  error?: string;
}) => {
  const [dismissed, setDismissed] = useClientState(false);
  const [requested, setRequested] = useClientState(false);
  const [roleSeen, setRoleSeen] = useClientState(false);

  const deal = view.deal;
  const taken = new Set(Object.values(deal?.taken ?? {}));
  const turn = view.players.find((player) => player.id === deal?.turnId);
  const myTurn = deal?.turnId === userId;
  const inProgress = !!deal?.turnId;
  const picked = !!deal && Object.hasOwn(deal.taken, userId);
  const role = picked && !roleSeen && (inProgress || requested) ? view.self : undefined;

  const handleTake = (index: number) => {
    if (!myTurn || disabled || picked || taken.has(index)) return;
    setRequested(true);
    send({ kind: 'take_card', number: index });
  };

  const handleOpenChange = (open: boolean) => {
    if (!open && role) setRoleSeen(true);
    setDismissed(!open);
  };

  const handleSeen = () => {
    setRoleSeen(true);
    if (!inProgress) setDismissed(true);
  };

  if (!deal || (!inProgress && !role)) return null;

  return (
    <Dialog open={!dismissed} onOpenChange={handleOpenChange}>
      {inProgress && (
        <DialogTrigger
          render={<Button type="button" variant="outline" className="justify-self-start" />}
        >
          Раздача ролей
        </DialogTrigger>
      )}
      <DialogContent className="@container max-w-5xl sm:p-8">
        <DialogHeader>
          <DialogTitle>{role ? 'Ваша роль' : 'Раздача ролей'}</DialogTitle>
          <DialogDescription>
            {role
              ? 'Эта карта видна только вам.'
              : myTurn
                ? 'Ваш ход. Выберите одну из закрытых карт.'
                : `Выбирает игрок №${(turn?.seat ?? 0) + 1} · ${turn?.name ?? 'Игрок'}`}
          </DialogDescription>
        </DialogHeader>
        {role ? (
          <>
            <RoleReveal self={role} />
            <Button
              type="button"
              variant="default"
              className="justify-self-center"
              onClick={handleSeen}
            >
              {inProgress ? 'К раздаче' : 'К игре'}
            </Button>
          </>
        ) : (
          <div className="grid justify-items-center gap-4">
            <Text role="status" className="m-0 text-sm text-muted-foreground tabular-nums">
              Карты выбрали {taken.size} из {deal.total}
            </Text>
            <div
              className="grid w-full max-w-2xl grid-cols-3 gap-2 min-[400px]:grid-cols-4 sm:grid-cols-5 md:gap-3"
              aria-label="Закрытые карты"
            >
              {Array.from({ length: deal.total }, (_, index) => (
                <DealCard
                  key={index}
                  index={index}
                  taken={taken.has(index)}
                  disabled={!myTurn || disabled}
                  onTake={handleTake}
                />
              ))}
            </div>
            {error && (
              <Text role="alert" className="m-0 text-destructive">
                {error}
              </Text>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
