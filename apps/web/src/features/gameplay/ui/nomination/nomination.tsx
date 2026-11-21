import { useForm, useWatch } from 'react-hook-form';
import type { SubmitEvent } from 'react';
import type { GameView } from '@shared/api';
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
  Form,
  Select,
  Text,
} from '@shared/ui';
import type { Send } from '../../model/types';

export const Nomination = ({
  view,
  userId,
  disabled,
  send,
}: {
  view: GameView;
  userId: string;
  disabled: boolean;
  send: Send;
}) => {
  const [open, setOpen] = useClientState(false);
  const methods = useForm({ defaultValues: { target: '' } });
  const target = useWatch({ control: methods.control, name: 'target' });

  const me = view.players.find((player) => player.id === userId);
  const nominated = new Set(
    view.history
      .filter((event) => event.kind === 'nomination' && event.day === view.day)
      .map((event) => event.targetId),
  );
  const used = view.history.some(
    (event) => event.kind === 'nomination' && event.day === view.day && event.playerId === userId,
  );
  const reason = disabled
    ? 'Дождитесь соединения и завершения текущего действия.'
    : !me?.alive || me.exiled
      ? 'Номинировать могут только живые участники.'
      : used
        ? 'Вы уже использовали дневную номинацию.'
        : view.pending
          ? 'Дождитесь решения Рассказчика по текущей заявке.'
          : '';
  const name = view.players.find((player) => player.id === target)?.name;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reason || !target || nominated.has(target)) return;
    send({ kind: 'nominate', targetId: target });
    setOpen(false);
  };

  return (
    <div className="grid min-w-0 justify-items-start gap-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          render={
            <Button type="button" variant={reason ? 'outline' : 'default'} disabled={!!reason} />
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
            <label className="grid gap-2">
              Игрок
              <Select
                {...methods.register('target', { required: 'Выберите игрока.' })}
                required
                disabled={!!reason}
              >
                <option value="">Выберите игрока</option>
                {[...view.players]
                  .sort((a, b) => a.seat - b.seat)
                  .map((player) => (
                    <option
                      key={player.id}
                      value={player.id}
                      disabled={nominated.has(player.id) || player.exiled || !!player.travelerRole}
                    >
                      №{player.seat + 1} · {player.name}
                      {nominated.has(player.id)
                        ? ' — уже номинирован'
                        : player.exiled
                          ? ' — изгнан'
                          : player.travelerRole
                            ? ' — доступно изгнание'
                            : ''}
                    </option>
                  ))}
              </Select>
            </label>
            {name && <Text className="m-0">Вы номинируете: {name}.</Text>}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>Отмена</DialogClose>
              <Button type="submit" variant="default" disabled={!!reason}>
                Номинировать {name ?? 'игрока'}
              </Button>
            </DialogFooter>
          </Form>
        </DialogContent>
      </Dialog>
      {reason && (
        <Text className="m-0 text-sm text-muted-foreground" role="status">
          {reason}
        </Text>
      )}
    </div>
  );
};
