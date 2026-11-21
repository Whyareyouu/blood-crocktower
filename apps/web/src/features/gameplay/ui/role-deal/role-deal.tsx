import { useRef } from 'react';
import type { GameView } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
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
import styles from './role-deal.module.css';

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

  const number = (
    <span
      className={`${styles.number} text-xs leading-tight tabular-nums`}
      aria-hidden={!taken || undefined}
    >
      {index + 1}
    </span>
  );

  return (
    <li className="grid aspect-[2/3] min-h-26 w-full min-w-0">
      {taken ? (
        <div
          className={`${styles.emptySlot} grid grid-rows-[minmax(min-content,1fr)_auto] place-items-center px-1 py-2 text-xs leading-tight text-muted-foreground`}
        >
          <span>Забрана</span>
          {number}
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className={`${styles.cardBack} relative isolate grid place-items-center p-0 font-normal text-link`}
          disabled={disabled}
          onClick={handleTake}
          aria-label={`Взять карту №${index + 1}`}
        >
          <span className={styles.art} aria-hidden="true">
            <span className={styles.arch} />
            <span className={styles.tower} />
            <span className={styles.door} />
          </span>
          {number}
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
          className="max-w-176 gap-4 border-input bg-background text-center sm:p-4 min-[651px]:p-8!"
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
            className="m-0 grid w-full max-w-88 grid-cols-3 gap-2 justify-self-center p-0 min-[651px]:max-w-none min-[651px]:grid-cols-5 md:gap-3"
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
