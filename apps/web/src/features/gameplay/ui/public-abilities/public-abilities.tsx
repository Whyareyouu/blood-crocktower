import type { GameAssignment, GameView } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Form,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  Select,
  Textarea,
  Title,
} from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Send } from '../../model/types';
import { PlayerOptions } from '../player-options';
import { RoleOptions } from '../role-options';

export const DuchessVisit = ({ disabled, send }: { disabled: boolean; send: Send }) => {
  const [open, setOpen] = useClientState(false);

  const closeOnSuccess = () => setOpen(false);

  const handleVisit = () => send({ kind: 'duchess_visit', yes: true }, closeOnSuccess);

  const handleCancel = () => send({ kind: 'duchess_visit', yes: false }, closeOnSuccess);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button type="button" variant="outline" />}>
        Визит к Герцогине
      </PopoverTrigger>
      <PopoverContent>
        <PopoverTitle>Визит к Герцогине</PopoverTitle>
        <Button type="button" variant="default" disabled={disabled} onClick={handleVisit}>
          Посетить Герцогиню
        </Button>
        <Button type="button" variant="outline" disabled={disabled} onClick={handleCancel}>
          Отменить визит
        </Button>
      </PopoverContent>
    </Popover>
  );
};

export const PublicAbilities = ({
  view,
  ability,
  disabled,
  send,
}: {
  view: GameView;
  ability: string;
  disabled: boolean;
  send: Send;
}) => {
  const handleGossip = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({ kind: 'gossip', text: String(data.get('text')) });
  };

  const handleMoonchild = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    send({ kind: 'moonchild', targetId: String(new FormData(event.currentTarget).get('target')) });
  };

  const handleAbility = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({ kind: 'ability', role: ability, text: String(data.get('text')) });
  };

  const handleSlayer = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    send({ kind: 'slayer', targetId: String(new FormData(event.currentTarget).get('target')) });
  };

  const handleJuggle = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const assignments: GameAssignment[] = [1, 2, 3, 4, 5].flatMap((n) => {
      const playerId = String(data.get(`juggle-player-${n}`) ?? '');
      const role = String(data.get(`juggle-role-${n}`) ?? '');
      return playerId && role ? [{ playerId, role }] : [];
    });
    send({ kind: 'juggle', assignments });
  };

  return (
    <>
      {ability === 'slayer' && (
        <Form onSubmit={handleSlayer} className="grid gap-4">
          <label className="grid gap-2">
            Цель выстрела
            <Select name="target" required defaultValue="" disabled={disabled}>
              <option value="" disabled>
                Выберите игрока
              </option>
              <PlayerOptions view={view} />
            </Select>
          </label>
          <Button disabled={disabled || !!view.pending}>Выстрелить</Button>
        </Form>
      )}
      {ability === 'gossip' && (
        <Form onSubmit={handleGossip}>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Публичная сплетня
            <Textarea name="text" required maxLength={2000} disabled={disabled} />
          </label>
          <Button disabled={disabled}>Заявить сплетню</Button>
        </Form>
      )}
      {ability === 'moonchild' && (
        <Form onSubmit={handleMoonchild}>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Публичный выбор Лунного дитя
            <Select name="target" disabled={disabled} required>
              {view.players
                .filter((p) => p.alive && !p.exiled)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </Select>
          </label>
          <Button disabled={disabled}>Объявить выбор</Button>
        </Form>
      )}
      {(ability === 'artist' || ability === 'savant') && (
        <Form onSubmit={handleAbility}>
          <label className={'my-4 grid min-w-0 gap-2'}>
            {ability === 'artist' ? 'Вопрос' : 'Обращение к Рассказчику'}
            <Textarea name="text" required maxLength={2000} rows={2} disabled={disabled} />
          </label>
          <Button disabled={disabled}>Передать Рассказчику</Button>
        </Form>
      )}
      {ability === 'juggler' && (
        <Form onSubmit={handleJuggle}>
          <Title as="h4" variant="subtitle">
            Публичное жонглирование: до пяти пар
          </Title>
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              className={
                'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4'
              }
              key={n}
            >
              <label className={'my-4 grid min-w-0 gap-2'}>
                Игрок {n}
                <Select name={`juggle-player-${n}`} disabled={disabled}>
                  <PlayerOptions view={view} optional />
                </Select>
              </label>
              <label className={'my-4 grid min-w-0 gap-2'}>
                Предполагаемая роль {n}
                <Select name={`juggle-role-${n}`} disabled={disabled}>
                  <RoleOptions optional />
                </Select>
              </label>
            </div>
          ))}
          <Button disabled={disabled}>Объявить жонглирование</Button>
        </Form>
      )}
    </>
  );
};
