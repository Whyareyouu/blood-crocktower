import { useRoleCatalog } from '@entities/role';
import type { GameView, Script } from '@shared/api';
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
  Title,
} from '@shared/ui';
import { useEffect, useId, useRef } from 'react';
import type { Send } from '../../model/types';
import {
  NightAbility,
  PublicReactions,
  StatementForm,
  useDeadlineClock,
} from '../../program-storyteller';
import { PublicAbilities } from '../public-abilities';
import { InformationList } from '../information-list';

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
  const [open, setOpen] = useClientState(false);
  const [resultStart, setResultStart] = useClientState<number | null>(null);
  const reasonId = useId();
  const resultHeading = useRef<HTMLHeadingElement>(null);

  const night = view.phase === 'night' || view.phase === 'first_night';
  const action = view.self?.nightAction;
  const ability = night ? action?.ability : view.self?.dayAbility;
  const timer = view.arbitration?.timer;
  const expiresAt = timer?.expiresAt;
  const remaining = useDeadlineClock(expiresAt, view.arbitration?.serverTime, !!expiresAt);

  const player = view.players.find((item) => item.id === userId);
  const information = view.self?.information ?? [];
  const results = resultStart === null ? [] : information.slice(resultStart);

  useEffect(() => {
    if (open && resultStart !== null) resultHeading.current?.focus();
  }, [open, resultStart]);

  const allowClarification = !night && (ability === 'artist' || ability === 'gossip');
  const reason = view.winner
    ? 'Партия завершена.'
    : player?.exiled
      ? 'Действие недоступно после изгнания.'
      : view.phase === 'role_deal' || !view.self
        ? 'Дождитесь раздачи ролей.'
        : disabled || (view.arbitration?.paused && !action && !allowClarification)
          ? 'Дождитесь возобновления партии или завершения текущего действия.'
          : !ability || (expiresAt && remaining === 0) || (ability === 'slayer' && view.pending)
            ? player?.alive === false && !ability
              ? 'Способность недоступна после смерти.'
              : 'Сейчас способность недоступна.'
            : '';
  const structured = ability === 'artist' || ability === 'savant' || ability === 'gossip';
  const ordinary = ability === 'slayer' || ability === 'juggler' || ability === 'moonchild';

  const handleOpen = (value: boolean) => {
    if (value) setResultStart(null);
    setOpen(value);
  };

  const sendAbility: Send = (command) => {
    if (reason) return;
    const before = information.length;
    send(command, (updated) => {
      if (command.kind === 'night_choice' || (updated.self?.information.length ?? 0) > before) {
        setResultStart(before);
      } else {
        setOpen(false);
      }
    });
  };

  const name = (id?: string) => view.players.find((item) => item.id === id)?.name ?? '—';

  return (
    <div className="grid min-w-0 justify-items-start gap-1">
      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="outline"
              disabled={!!reason}
              aria-describedby={reason ? reasonId : undefined}
            />
          }
        >
          Применить способность
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Применить способность</DialogTitle>
            {ability && resultStart === null && (
              <DialogDescription>{roleName(ability)}</DialogDescription>
            )}
          </DialogHeader>
          {error && (
            <Text role="alert" className="m-0 text-destructive">
              {error}
            </Text>
          )}
          {resultStart !== null ? (
            <div className="grid gap-3">
              <Title as="h3" variant="subtitle" className="m-0" tabIndex={-1} ref={resultHeading}>
                {results.length ? 'Личные сведения' : 'Ход принят'}
              </Title>
              {results.length ? (
                <InformationList information={results} name={name} />
              ) : (
                <Text className="m-0 text-sm text-muted-foreground">
                  Итоги ночи объявляются на рассвете.
                </Text>
              )}
            </div>
          ) : ability ? (
            <section className="grid min-w-0 gap-4" aria-label="Действие способности">
              {reason && <Text className="m-0 text-sm text-muted-foreground">{reason}</Text>}
              {night && action ? (
                <NightAbility
                  action={action}
                  view={view}
                  userId={userId}
                  script={script}
                  disabled={!!reason}
                  send={sendAbility}
                />
              ) : view.arbitration && structured ? (
                <StatementForm
                  view={view}
                  ability={ability}
                  disabled={!!reason}
                  send={sendAbility}
                />
              ) : ordinary || structured ? (
                <PublicAbilities
                  view={view}
                  ability={ability}
                  disabled={!!reason}
                  send={sendAbility}
                />
              ) : (
                <PublicReactions
                  view={view}
                  ability={ability}
                  disabled={!!reason}
                  send={sendAbility}
                />
              )}
            </section>
          ) : (
            <Text className="m-0 text-sm text-muted-foreground">{reason}</Text>
          )}
        </DialogContent>
      </Dialog>
      {reason && (
        <Text id={reasonId} className="m-0 max-w-56 text-xs text-muted-foreground">
          {reason}
        </Text>
      )}
    </div>
  );
};
