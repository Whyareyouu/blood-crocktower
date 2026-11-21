import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import type { GameAssignment, GameView } from '@shared/api';
import { Button, Select, Text, Textarea } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Send } from '../../model/types';
import { useDeadlineClock } from '../../program-storyteller';
import { PlayerOptions } from '../player-options';
import { RoleOptions } from '../role-options';

export const TableAbilities = ({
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
  const arbitration = view.arbitration;
  const discussion = view.phase === 'day' && arbitration?.timer?.kind === 'discussion';
  const expiresAt = discussion ? arbitration?.timer?.expiresAt : undefined;
  const remaining = useDeadlineClock(expiresAt, arbitration?.serverTime, !!expiresAt);

  const canVote = view.players.some(
    (player) => player.id === userId && player.alive && !player.exiled,
  );
  const voted = !!arbitration?.endDayVoted;
  const threshold = arbitration?.endDayThreshold;

  const handleEndDayVote = () => send({ kind: 'end_day_vote', yes: !voted });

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

  const handleClaim = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    send({ kind: 'claim', text: String(new FormData(form).get('text')) }, () => form.reset());
  };

  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-link">Публичные действия</summary>
      {discussion && threshold !== undefined && (
        <div className="my-2 grid justify-items-start gap-2">
          <Text className="m-0 text-sm text-muted-foreground" role="status">
            {arbitration?.endDayVotes ?? 0} из {threshold} голосов за завершение обсуждения
          </Text>
          {canVote && (
            <Button
              type="button"
              variant="outline"
              disabled={disabled || !expiresAt || remaining === 0}
              onClick={handleEndDayVote}
            >
              {voted ? 'Отозвать голос' : 'Голосовать за завершение обсуждения'}
            </Button>
          )}
        </div>
      )}
      <Form onSubmit={handleClaim} className="my-2 grid gap-3">
        <label className="grid gap-2">
          Публичное заявление
          <Textarea name="text" required maxLength={2000} rows={2} disabled={disabled} />
        </label>
        <Button disabled={disabled}>Опубликовать заявление</Button>
      </Form>
      {view.players.some((p) => p.travelerRole === 'beggar' && !p.exiled) && (
        <Form onSubmit={handleDonateVote} className="my-2 grid gap-3">
          <label className="grid gap-2">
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
          <Button disabled={disabled}>Передать голос</Button>
        </Form>
      )}
      {view.fabled?.includes('duchess') && (
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={disabled} onClick={handleDuchessVisit}>
            Посетить Герцогиню
          </Button>
          <Button disabled={disabled} onClick={handleCancelDuchessVisit}>
            Отменить визит к Герцогине
          </Button>
        </div>
      )}
    </details>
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
