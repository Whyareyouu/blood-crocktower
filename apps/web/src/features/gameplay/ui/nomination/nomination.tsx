import { useForm, useWatch } from 'react-hook-form';
import { useId, type SubmitEvent } from 'react';
import type { GamePublicPlayer, GameView } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
  Field,
  FieldLabel,
  Form,
  Select,
  Text,
} from '@shared/ui';
import type { Send } from '../../model/types';
import { useDeadlineClock } from '../../program-storyteller';

export const Nomination = ({
  view,
  userId,
  disabled,
  error,
  send,
}: {
  view: GameView;
  userId: string;
  disabled: boolean;
  error?: string;
  send: Send;
}) => {
  const [open, setOpen] = useClientState(false);
  const methods = useForm({ defaultValues: { target: '' } });
  const target = useWatch({ control: methods.control, name: 'target' });
  const reasonId = useId();
  const targetId = useId();

  const timer = view.arbitration?.timer;
  const phaseOpen = view.phase === (view.candidateVoting ? 'day' : 'nominations');
  const expiresAt = phaseOpen ? timer?.expiresAt : undefined;
  const remaining = useDeadlineClock(expiresAt, view.arbitration?.serverTime, !!expiresAt);

  const me = view.players.find((player) => player.id === userId);
  const nominated = new Set(
    view.history
      .filter((event) => event.kind === 'nomination' && event.day === view.day)
      .map((event) => event.targetId),
  );
  const used =
    view.history.filter(
      (event) =>
        (event.kind === 'nomination' ||
          (view.candidateVoting && event.kind === 'nomination_request')) &&
        event.day === view.day &&
        event.playerId === userId,
    ).length >= (view.self?.bansheeActivated ? 2 : 1);

  const canTarget = (player: GamePublicPlayer) =>
    !nominated.has(player.id) && !player.exiled && !player.travelerRole;
  const paused = view.recoveryPaused || view.storytellerPaused || view.arbitration?.paused;

  const reason = view.winner
    ? 'Партия завершена.'
    : (!me?.alive && !view.self?.bansheeActivated) || me?.exiled
      ? 'Номинировать могут только живые участники.'
      : expiresAt && remaining === 0
        ? 'Номинации сейчас закрыты.'
        : paused
          ? 'Дождитесь возобновления партии.'
          : used
            ? 'Вы уже использовали дневную номинацию.'
            : view.pending
              ? 'Дождитесь решения Рассказчика по текущей заявке.'
              : !view.players.some(canTarget)
                ? 'Сейчас некого номинировать.'
                : '';
  const candidate = view.players.find((player) => player.id === target);

  const handleOpen = (value: boolean) => {
    if (value) methods.reset();
    setOpen(value);
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled || reason || !candidate || !canTarget(candidate)) return;
    send({ kind: 'nominate', targetId: candidate.id }, () => setOpen(false));
  };

  if (!phaseOpen) return null;

  return (
    <div className="grid min-w-0 justify-items-start gap-1">
      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant={reason ? 'outline' : 'default'}
              disabled={disabled || !!reason}
              aria-describedby={reason ? reasonId : undefined}
            />
          }
        >
          Номинировать
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Номинировать игрока</DialogTitle>
            <DialogDescription>
              Номинация видна всем. За день можно номинировать один раз; одного игрока нельзя
              номинировать повторно.
            </DialogDescription>
          </DialogHeader>
          <Form methods={methods} onSubmit={handleSubmit} className="grid gap-6">
            <Field>
              <FieldLabel htmlFor={targetId}>Игрок</FieldLabel>
              <Select
                {...methods.register('target', { required: 'Выберите игрока.' })}
                id={targetId}
                required
                disabled={disabled || !!reason}
              >
                <option value="">Выберите игрока</option>
                {[...view.players]
                  .sort((a, b) => a.seat - b.seat)
                  .map((player) => (
                    <option key={player.id} value={player.id} disabled={!canTarget(player)}>
                      №{player.seat + 1} · {player.name}
                      {nominated.has(player.id)
                        ? ' — уже номинирован'
                        : player.exiled
                          ? ' — изгнан'
                          : player.travelerRole
                            ? ' — доступно изгнание'
                            : player.alive
                              ? ''
                              : ' — мёртв'}
                    </option>
                  ))}
              </Select>
            </Field>
            {candidate && <Text className="m-0">Вы номинируете: {candidate.name}.</Text>}
            {error && (
              <Text className="m-0 text-destructive" role="alert">
                {error}
              </Text>
            )}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>Отмена</DialogClose>
              <Button
                type="submit"
                variant="default"
                disabled={disabled || !!reason || !candidate || !canTarget(candidate)}
              >
                Номинировать {candidate?.name ?? 'игрока'}
              </Button>
            </DialogFooter>
          </Form>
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
