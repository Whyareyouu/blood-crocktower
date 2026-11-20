import type { SubmitEvent } from 'react';
import { LockKeyhole } from 'lucide-react';
import { useRoleCatalog } from '@entities/role';
import type { GameView } from '@shared/api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Form,
  Select,
  Text,
  Textarea,
} from '@shared/ui';
import type { Send } from '../../model/types';
import {
  NightOrders,
  ProgramClock,
  PublicReactions,
  StatementForm,
} from '../../program-storyteller';
import { PlayerOptions } from '../player-options';
import { PublicAbilities } from '../public-abilities';

export const PlayerActions = ({
  view,
  night,
  disabled,
  privateDisabled,
  error,
  send,
}: {
  view: GameView;
  night: boolean;
  disabled: boolean;
  privateDisabled: boolean;
  error?: string;
  send: Send;
}) => {
  const { roleDescription, roleName } = useRoleCatalog();

  const role = view.self?.role;

  const handleSlayer = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    send({ kind: 'slayer', targetId: String(new FormData(event.currentTarget).get('target')) });
  };

  const handleClaim = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    send({ kind: 'claim', text: String(new FormData(form).get('text')) }, () => form.reset());
  };

  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant={night ? 'default' : 'outline'} />}>
        Использовать способность
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{night ? 'Ваш ночной выбор' : 'Дневные способности'}</DialogTitle>
          <DialogDescription>
            {role ? `${roleName(role)}. ${roleDescription(role)}` : 'Выберите действие и его цель.'}
          </DialogDescription>
        </DialogHeader>
        {error && (
          <Text role="alert" className="m-0 text-destructive">
            {error}
          </Text>
        )}
        {privateDisabled && (
          <Text className="m-0 text-sm text-muted-foreground" role="status">
            {view.recoveryPaused
              ? 'Партия восстановлена. Дождитесь её возобновления.'
              : view.arbitration?.proposals.some(
                    (proposal) => proposal.id && proposal.status === 'pending',
                  )
                ? 'Дождитесь окончания голосования за исправление.'
                : 'Дождитесь соединения или завершения отправки.'}
          </Text>
        )}
        {night ? (
          <>
            {view.arbitration?.timer && (
              <ProgramClock view={view} disabled={disabled} send={send} />
            )}
            <NightOrders key={role} view={view} disabled={privateDisabled} send={send} />
            <Text className="m-0 flex items-center gap-2 text-sm text-muted-foreground">
              <LockKeyhole className="size-4 shrink-0" aria-hidden="true" />
              Выбор скрыт от других игроков.
            </Text>
          </>
        ) : (
          <div className="grid gap-2">
            {view.arbitration && (
              <>
                <StatementForm view={view} send={send} day disabled={privateDisabled} />
                <PublicReactions view={view} send={send} disabled={privateDisabled} />
              </>
            )}
            <details open={role === 'slayer' || undefined}>
              <summary className="min-h-11 cursor-pointer py-2 text-link">
                Публичное действие Истребителя
              </summary>
              <Form onSubmit={handleSlayer} className="my-2 grid gap-3">
                <label className="grid gap-2">
                  Цель выстрела
                  <Select name="target" required defaultValue="" disabled={disabled}>
                    <option value="" disabled>
                      Выберите игрока
                    </option>
                    <PlayerOptions view={view} />
                  </Select>
                </label>
                <Button disabled={disabled || !!view.pending}>Заявить выстрел</Button>
              </Form>
            </details>
            <PublicAbilities view={view} disabled={disabled} send={send} />
            <details>
              <summary className="min-h-11 cursor-pointer py-2 text-link">
                Публичное заявление
              </summary>
              <Form onSubmit={handleClaim} className="my-2 grid gap-3">
                <label className="grid gap-2">
                  Публичное заявление
                  <Textarea name="text" required maxLength={2000} rows={2} disabled={disabled} />
                </label>
                <Button disabled={disabled}>Опубликовать заявление</Button>
              </Form>
            </details>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
