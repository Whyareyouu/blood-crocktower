import { useRef } from 'react';
import type { GameView } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  ClocktowerIcon,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
    <li className="grid min-h-36 min-w-0 min-[651px]:min-h-44">
      {taken ? (
        <div className="relative grid content-center rounded-(--radius-6) border border-dashed border-input px-1 text-xs text-muted-foreground">
          Забрана
          <span className="absolute inset-x-1 bottom-1 tabular-nums">{index + 1}</span>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="relative grid content-center justify-items-center rounded-(--radius-6) border-(--paper-border) bg-(--role-deal-card-back) p-1 font-normal text-link after:pointer-events-none after:absolute after:inset-1 after:rounded-(--radius-4) after:border after:border-(--border) enabled:hover:border-ring enabled:hover:bg-popover"
          disabled={disabled}
          onClick={handleTake}
          aria-label={`Взять карту №${index + 1}`}
        >
          <ClocktowerIcon className="h-11! w-7!" />
          <span className="absolute inset-x-1 bottom-1 text-xs tabular-nums" aria-hidden="true">
            {index + 1}
          </span>
        </Button>
      )}
    </li>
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
  const titleRef = useRef<HTMLHeadingElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);

  const deal = view.deal;
  const assignments = deal?.taken ?? {};
  const taken = new Set(Object.values(assignments));
  const turn = view.players.find((player) => player.id === deal?.turnId);
  const myTurn = deal?.turnId === userId;
  const inProgress = !!deal?.turnId;
  const picked = Object.hasOwn(assignments, userId);
  const role = picked && !roleSeen && (inProgress || requested) ? view.self : undefined;
  const progress = deal ? `Карты выбрали ${taken.size} из ${deal.total}` : '';
  const next = view.players
    .filter((player) => player.id !== userId && !Object.hasOwn(assignments, player.id))
    .toSorted((first, second) => first.seat - second.seat)[0];

  const handleTake = (index: number) => {
    if (!myTurn || disabled || picked || taken.has(index)) return;
    setRequested(true);
    send({ kind: 'take_card', number: index });
  };

  const handleOpenChange = (open: boolean) => {
    if (role) {
      if (!open) setRoleSeen(true);
    } else {
      setDismissed(!open);
    }
  };

  const handleSeen = () => setRoleSeen(true);

  const focusAfterReveal = () => statusRef.current ?? document.getElementById('game-title') ?? true;

  if (!deal || (!inProgress && !role)) return null;

  return (
    <Dialog open={!!role || (myTurn && !dismissed)} onOpenChange={handleOpenChange}>
      {inProgress && (
        <div className="flex flex-wrap items-center gap-3">
          {myTurn && (
            <DialogTrigger render={<Button type="button" variant="outline" />}>
              Выбрать карту
            </DialogTrigger>
          )}
          <Text ref={statusRef} role="status" tabIndex={-1} className="m-0 text-sm tabular-nums">
            {progress}
            {turn && !myTurn && ` · Карту выбирает №${turn.seat + 1} · ${turn.name}`}
          </Text>
        </div>
      )}
      {role ? (
        <DialogContent className="@container max-w-5xl sm:p-8" finalFocus={focusAfterReveal}>
          <DialogHeader>
            <DialogTitle>Ваша роль</DialogTitle>
          </DialogHeader>
          <RoleReveal self={role} />
          <Button
            type="button"
            variant="default"
            className="justify-self-center"
            onClick={handleSeen}
          >
            К игре
          </Button>
        </DialogContent>
      ) : myTurn ? (
        <DialogContent
          className="max-w-240 gap-4 border-input bg-background text-center sm:p-4 min-[651px]:p-10!"
          initialFocus={titleRef}
        >
          <DialogHeader className="items-center gap-1 px-10 pt-0 sm:pe-10">
            {turn && (
              <Text className="m-0 text-xs">
                Место №{turn.seat + 1} · {turn.name}
              </Text>
            )}
            <DialogTitle
              ref={titleRef}
              tabIndex={-1}
              className="font-sans focus-visible:outline-none!"
            >
              Ваш ход
            </DialogTitle>
            <DialogDescription className="text-sm">
              {disabled ? 'Выбор карты временно недоступен' : 'Выберите одну из закрытых карт'}
            </DialogDescription>
            <Text className="m-0 text-xs tabular-nums">{progress}</Text>
          </DialogHeader>
          <ol
            className="m-0 grid grid-cols-3 gap-2 p-0 min-[651px]:grid-cols-5"
            aria-label="Карты ролей"
          >
            {Array.from({ length: deal.total }, (_, index) => (
              <DealCard
                key={index}
                index={index}
                taken={taken.has(index)}
                disabled={disabled}
                onTake={handleTake}
              />
            ))}
          </ol>
          {(error || next) && (
            <DialogFooter className="grid grid-cols-1 justify-items-center gap-2">
              {error && (
                <Text role="alert" className="m-0 text-destructive">
                  {error}
                </Text>
              )}
              {next && (
                <Text className="m-0 text-xs">
                  Далее: №{next.seat + 1} · {next.name}
                </Text>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      ) : null}
    </Dialog>
  );
};
