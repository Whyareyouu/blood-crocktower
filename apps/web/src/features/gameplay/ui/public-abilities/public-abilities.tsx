import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import type { GameAssignment, GameView } from '@shared/api';
import { Button, Select, Text, Textarea } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Send } from '../../model/types';
import { PlayerOptions } from '../player-options';
import { RoleOptions } from '../role-options';

export const PublicAbilities = ({
  view,
  disabled,
  send,
}: {
  view: GameView;
  disabled: boolean;
  send: Send;
}) => {
  const role = view.self?.role;
  const showByDefault =
    role === 'moonchild' ||
    role === 'juggler' ||
    (!view.arbitration && (role === 'artist' || role === 'savant' || role === 'gossip'));

  const handleDonateVote = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    send({
      kind: 'donate_vote',
      targetId: String(new FormData(event.currentTarget).get('target')),
    });
  };

  const handleDuchessVisit = () => {
    return send({ kind: 'duchess_visit', yes: true });
  };

  const handleCancelDuchessVisit = () => {
    return send({ kind: 'duchess_visit', yes: false });
  };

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
    send({ kind: 'ability', role: String(data.get('role')), text: String(data.get('text')) });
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
    <details open={showByDefault || undefined}>
      <summary className={'min-h-11 cursor-pointer py-2 text-link'}>
        Заявления и особые дневные действия
      </summary>
      <Text className={'my-2 text-sm text-muted-foreground'}>
        Формы одинаковы для всех персонажей. Публичное заявление не подтверждает вашу настоящую
        способность.
      </Text>
      {view.players.some((p) => p.travelerRole === 'beggar' && !p.exiled) && (
        <Form onSubmit={handleDonateVote}>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Передать свой посмертный голос Нищему
            <Select name="target" required disabled={disabled}>
              {view.players
                .filter((p) => p.travelerRole === 'beggar' && !p.exiled)
                .map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
            </Select>
          </label>
          <Button disabled={disabled}>Передать оставшийся посмертный голос</Button>
        </Form>
      )}
      {view.fabled?.includes('duchess') && (
        <div className={'flex flex-wrap items-center gap-3'}>
          <Button disabled={disabled} onClick={handleDuchessVisit}>
            Посетить Герцогиню
          </Button>
          <Button disabled={disabled} onClick={handleCancelDuchessVisit}>
            Отменить визит к Герцогине
          </Button>
        </div>
      )}
      {!view.arbitration && (
        <Form onSubmit={handleGossip}>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Публичная сплетня
            <Textarea name="text" required maxLength={2000} disabled={disabled} />
          </label>
          <Button disabled={disabled}>Заявить сплетню</Button>
        </Form>
      )}
      <Form onSubmit={handleMoonchild}>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Публичный выбор Лунного дитя
          <Select name="target" disabled={disabled} required>
            <PlayerOptions view={view} />
          </Select>
        </label>
        <Button disabled={disabled}>Объявить выбор</Button>
      </Form>
      {!view.arbitration && (
        <Form onSubmit={handleAbility}>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Приватное обращение
            <Select
              name="role"
              defaultValue={view.self?.role === 'savant' ? 'savant' : 'artist'}
              disabled={disabled}
            >
              <option value="artist">Вопрос Художника</option>
              <option value="savant">Два утверждения Учёного</option>
            </Select>
          </label>
          <label className={'my-4 grid min-w-0 gap-2'}>
            Вопрос или пояснение
            <Textarea name="text" required maxLength={2000} rows={2} disabled={disabled} />
          </label>
          <Button disabled={disabled}>Передать Рассказчику</Button>
        </Form>
      )}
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
    </details>
  );
};
