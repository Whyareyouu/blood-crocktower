import type { SubmitEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { GameView } from '@shared/api';
import { Button, Form, Input, Text, Title } from '@shared/ui';
import type { Send } from '../../model/types';

export const RoleDeal = ({
  view,
  userId,
  send,
  disabled,
}: {
  view: GameView;
  userId: string;
  send: Send;
  disabled: boolean;
}) => {
  const methods = useForm({ defaultValues: { card: '' } });
  const card = useWatch({ control: methods.control, name: 'card' });

  const deal = view.deal;
  const taken = Object.values(deal?.taken ?? {});
  const turn = view.players.find((player) => player.id === deal?.turnId);
  const myTurn = deal?.turnId === userId;
  const picked = !!deal && userId in deal.taken;

  const handleTake = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!myTurn || disabled || card === '' || taken.includes(Number(card))) return;
    send({ kind: 'take_card', number: Number(card) });
  };

  if (!deal || !deal.turnId) return null;

  return (
    <section className="grid gap-4 rounded-xl bg-card p-4 sm:p-6" aria-label="Раздача ролей">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Title as="h3" className="m-0">
          {myTurn ? 'Ваш ход' : 'Раздача ролей'}
        </Title>
        <Text className="m-0 text-sm tabular-nums">
          Карты выбрали {taken.length} из {deal.total}
        </Text>
      </div>
      <Text className="m-0" role="status">
        {myTurn
          ? 'Выберите закрытую карту и подтвердите выбор.'
          : picked
            ? 'Карта сохранена. Роль уже доступна в личном окне. Дождитесь остальных участников.'
            : `Сейчас выбирает №${(turn?.seat ?? 0) + 1} · ${turn?.name ?? 'участник'}.`}
      </Text>
      <Form methods={methods} onSubmit={handleTake} className="grid gap-4">
        <fieldset
          disabled={!myTurn || disabled}
          className="m-0 min-w-0 rounded-lg border border-solid border-(--border) p-3"
        >
          <legend>Закрытые карты</legend>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(4rem,1fr))] gap-3">
            {Array.from({ length: deal.total }, (_, index) => (
              <label
                key={index}
                className={`grid min-h-24 cursor-pointer place-items-center gap-2 rounded-lg border border-solid p-2 ${taken.includes(index) ? 'border-(--border) bg-background text-muted-foreground' : card === String(index) ? 'border-ring bg-secondary' : 'border-(--control-border) bg-background'}`}
              >
                <Input
                  {...methods.register('card', { required: true })}
                  type="radio"
                  value={String(index)}
                  disabled={!myTurn || disabled || taken.includes(index)}
                  required
                  className="min-h-5 w-5"
                />
                <span className="text-center text-sm">
                  {taken.includes(index) ? 'Выбрана' : `Карта ${index + 1}`}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {myTurn && (
          <Button type="submit" variant="default" disabled={disabled}>
            Взять карту
          </Button>
        )}
      </Form>
      {disabled && (
        <Text className="m-0 text-sm">
          Выбор временно недоступен. Дождитесь восстановления соединения или завершения текущего
          действия.
        </Text>
      )}
    </section>
  );
};
