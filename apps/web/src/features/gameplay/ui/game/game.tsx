'use client';

import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import type { GameView, RoomView } from '@shared/api';
import { Button, Select, Text } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { bindGameCommands, type GameCommandConnection } from '../../model/game-commands';
import { ProgramTools } from '../../program-storyteller';
import { ExpansionContest } from '../expansion-contest/expansion-contest';
import { GameBallotPanel } from '../game-ballot-panel';
import { TableAbilities } from '../public-abilities';
import { PrivateCharacter } from '../private-character';
import { StartPreparation } from '../start-preparation';
import { GameResult } from '../game-result';
import { GameTable } from '../game-table/game-table';
import { Nomination } from '../nomination/nomination';
import { GameNotes } from '../game-notes/game-notes';
import { PlayerActions } from '../player-actions';
import { RoleDeal } from '../role-deal/role-deal';

const GamePanel = ({
  room,
  userId,
  view,
  connection,
  compactWaiting = false,
  error,
}: {
  room: RoomView;
  userId: string;
  view: GameView | null | undefined;
  connection: GameCommandConnection;
  compactWaiting?: boolean;
  error?: string;
}) => {
  const { roleName } = useRoleCatalog();

  const storyteller = room.room.mode === 'human_storyteller' && room.storytellerId === userId;
  const canStart =
    storyteller || (room.room.mode === 'program_storyteller' && room.room.creator.id === userId);
  const {
    send,
    privateDisabled,
    playDisabled: disabled,
    programDisabled,
  } = bindGameCommands(room.room.id, view, connection);

  if (view === undefined) return <Text role="status">Загружаем состояние партии…</Text>;
  if (!view)
    return (
      <StartPreparation
        room={room}
        canStart={canStart}
        disabled={disabled}
        action={connection.action}
        change={connection.change}
        onView={connection.onView}
        compact={compactWaiting}
      />
    );

  if (view.phase === 'finished' && !view.winner) {
    return <Text role="status">Тестовая партия завершена принудительно.</Text>;
  }

  const name = (id?: string) => view.players.find((p) => p.id === id)?.name ?? '—';

  const player = view.players.find((p) => p.id === userId);
  const playing = !!player && !player.exiled;
  const finished = !!view.winner;
  const day = ['day', 'nominations', 'vote_preparation', 'voting', 'execution'].includes(
    view.phase,
  );
  const publicVoudon = view.players.some(
    (p) => p.travelerRole === 'voudon' && p.alive && !p.exiled,
  );
  const ballot = view.ballot;
  const self = view.self;

  const handleExile = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    send({ kind: 'exile', targetId: String(new FormData(e.currentTarget).get('target')) });
  };

  const handleAcknowledge = () => {
    if (self?.nightCall) send({ kind: 'storyteller_call_ack', callId: self.nightCall.id });
  };

  return (
    <section className="grid min-w-0 gap-6" aria-labelledby="game-title">
      <div className="sr-only">
        <Title as="h3" variant="subsection" id="game-title" tabIndex={-1}>
          Партия
        </Title>
      </div>
      {view.result && view.winner && (
        <GameResult result={view.result} winner={view.winner} players={view.players} />
      )}
      {view.recoveryPaused && (
        <div
          className="grid gap-4 rounded-xl border border-solid border-(--border) bg-card p-4"
          role="status"
        >
          <Text>
            Партия восстановлена после перезапуска сервера и находится на паузе. Места, персонажи,
            сообщения и сохранённые выборы сохранены. Ведущий может продолжить с прежнего момента.
          </Text>
        </div>
      )}
      {view.expansionContest && (
        <ExpansionContest
          contest={view.expansionContest}
          name={name}
          send={send}
          disabled={disabled}
        />
      )}
      <GameTable
        roomId={room.room.id}
        view={view}
        showPhase={compactWaiting}
        voting={{ userId, disabled: disabled || !!view.expansionContest, send }}
      />
      {room.room.mode === 'human_storyteller' && self?.nightCall && (
        <div
          className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-(--border) bg-card p-4"
          role="status"
        >
          <Text className="m-0">
            {self.nightCall.acknowledged
              ? 'Вы подтвердили вызов Рассказчика.'
              : 'Рассказчик позвал вас для ночного хода.'}
          </Text>
          {!self.nightCall.acknowledged && (
            <Button type="button" variant="default" disabled={disabled} onClick={handleAcknowledge}>
              Подтвердить вызов
            </Button>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-start gap-3" role="group" aria-label="Личные действия">
        {self && <PrivateCharacter key={self.role} self={self} players={view.players} />}
        {playing && <GameNotes />}
        {player && !view.expansionContest && (
          <>
            <PlayerActions
              view={view}
              userId={userId}
              script={room.room.script}
              disabled={privateDisabled}
              error={error}
              send={send}
            />
            <Nomination view={view} userId={userId} disabled={disabled} error={error} send={send} />
          </>
        )}
        {playing && self && !view.deal && (
          <Text className="m-0 text-xs text-muted-foreground sm:ms-auto">Роль получена</Text>
        )}
      </div>
      {!compactWaiting && view.deal && (
        <RoleDeal view={view} userId={userId} send={send} disabled={disabled} error={error} />
      )}
      {view.fabled?.length ? (
        <Text>Сказочники в игре: {view.fabled.map(roleName).join(', ')}</Text>
      ) : null}
      {view.pending && (
        <Text role="status">
          {name(view.pending.playerId)}{' '}
          {view.pending.kind === 'slayer' ? 'заявляет выстрел в' : 'номинирует'}{' '}
          {name(view.pending.targetId)}. Рассказчик разрешает действие.
        </Text>
      )}
      {view.phase === 'fiddler' && playing && !finished && (
        <div className="grid gap-4 rounded-xl border border-solid border-(--border) bg-card p-4">
          <Title as="h4" variant="subtitle">
            Финальный выбор Скрипача
          </Title>
          <Text>
            Все игроки, включая мёртвых, выбирают одного из двух соперников. Посмертный голос не
            расходуется.
          </Text>
          {view.fiddler?.map((id) => {
            const supported =
              view.history.findLast(
                (event) =>
                  event.kind === 'fiddler_vote' &&
                  event.playerId === userId &&
                  event.targetId === id,
              )?.yes ?? false;

            const handleFiddlerVote = () => {
              return send({ kind: 'fiddler_vote', targetId: id, yes: !supported });
            };

            return (
              <Button
                key={id}
                disabled={disabled}
                aria-pressed={supported}
                onClick={handleFiddlerVote}
              >
                {supported ? 'Снять поддержку' : 'Поддержать'} {name(id)}
              </Button>
            );
          })}
        </div>
      )}
      {playing && day && !finished && (
        <TableAbilities view={view} userId={userId} disabled={disabled} send={send} />
      )}
      {ballot && !finished && (!view.candidateVoting || ballot.kind === 'exile') && (
        <GameBallotPanel
          userId={userId}
          ballot={ballot}
          name={name}
          playing={playing}
          finished={finished}
          disabled={disabled}
          publicVoudon={publicVoudon}
          view={view}
          send={send}
        />
      )}
      {playing &&
        !finished &&
        day &&
        view.phase !== 'vote_preparation' &&
        view.players.some((p) => p.travelerRole && p.alive && !p.exiled) &&
        !ballot && (
          <Form onSubmit={handleExile}>
            <label className="my-4 grid gap-2">
              Предложить изгнание Странника
              <Select name="target" required disabled={disabled}>
                {view.players
                  .filter((p) => p.travelerRole && p.alive && !p.exiled)
                  .map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.name} · {roleName(p.travelerRole)}
                    </option>
                  ))}
              </Select>
            </label>
            <Text className="text-sm text-muted-foreground">
              За изгнание голосуют и живые, и мёртвые; посмертный голос не расходуется. Изгнание
              может вызвать смерть, но не считается казнью; игрок остаётся участником партии.
            </Text>
            <Button disabled={disabled || !!view.pending}>Предложить изгнание</Button>
          </Form>
        )}
      {room.room.mode === 'program_storyteller' && (
        <ProgramTools userId={userId} view={view} disabled={programDisabled} send={send} />
      )}
    </section>
  );
};

export default GamePanel;
