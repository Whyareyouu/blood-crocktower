'use client';

import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import type { GameView, RoomView } from '@shared/api';
import { Button, Select, Text } from '@shared/ui';
import type { ReactNode, SubmitEvent } from 'react';
import { cn } from '@shared/lib/utils';
import { bindGameCommands, type GameCommandConnection } from '../../model/game-commands';
import { ProgramTools } from '../../program-storyteller';
import { CorrectionVote } from '../../program-storyteller/ui/correction-vote';
import { ExpansionContest } from '../expansion-contest/expansion-contest';
import { GameBallotPanel } from '../game-ballot-panel';
import { DuchessVisit } from '../public-abilities';
import { PrivateCharacter } from '../private-character';
import { StartPreparation } from '../start-preparation';
import { GameResult } from '../game-result';
import { GameTable } from '../game-table/game-table';
import { CandidateVote } from '../game-table/candidate-vote';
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
  communication,
  error,
}: {
  room: RoomView;
  userId: string;
  view: GameView | null | undefined;
  connection: GameCommandConnection;
  compactWaiting?: boolean;
  communication?: ReactNode;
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
    return view.interruptedReason ? (
      <section className="grid gap-2 rounded-xl bg-card p-4" role="status">
        <Title as="h3" variant="section" className="m-0">
          Партия прервана
        </Title>
        <Text className="m-0 whitespace-pre-wrap wrap-anywhere">{view.interruptedReason}</Text>
        <Text className="m-0 text-sm text-muted-foreground">Победитель не определён.</Text>
      </section>
    ) : (
      <Text role="status">Тестовая партия завершена принудительно.</Text>
    );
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
  const nightCall =
    !finished && room.room.mode === 'human_storyteller' ? self?.nightCall : undefined;
  const voting = { userId, disabled: disabled || !!view.expansionContest, send };
  const showVoteHud = !finished && !!communication && !!view.voteTimer;
  const urgent = showVoteHud || (!!nightCall && !nightCall.acknowledged);
  const tableActions = playing && day && !finished && !view.expansionContest;
  const endProposal = view.arbitration?.proposals.find(
    (proposal) => proposal.kind === 'end_game' && proposal.status === 'pending' && proposal.id,
  );

  const handleExile = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    send({ kind: 'exile', targetId: String(new FormData(e.currentTarget).get('target')) });
  };

  const handleAcknowledge = () => {
    if (nightCall) send({ kind: 'storyteller_call_ack', callId: nightCall.id });
  };

  return (
    <section
      className={cn('grid min-w-0 gap-6', communication && 'gap-4', urgent && 'max-lg:pb-48')}
      aria-labelledby="game-title"
    >
      <div className="sr-only">
        <Title as="h3" variant="subsection" id="game-title" tabIndex={-1}>
          Партия
        </Title>
      </div>
      {view.result && view.winner && (
        <GameResult
          result={view.result}
          winner={view.winner}
          players={view.players}
          day={view.day}
        />
      )}
      {endProposal && (
        <ul aria-label="Голосование о завершении партии">
          <CorrectionVote
            proposal={endProposal}
            view={view}
            userId={userId}
            disabled={connection.disabled}
            send={send}
          />
        </ul>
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
      {playing && view.phase === 'preparation' && !view.deal && !self && (
        <Text role="status" className="m-0 rounded-xl border border-(--border) bg-card p-4">
          Рассказчик готовит состав партии. Раздача начнётся после его сохранения.
        </Text>
      )}
      {(nightCall || showVoteHud) && (
        <div
          aria-label={showVoteHud ? 'Голосование' : 'Ночной вызов'}
          role="group"
          className={cn(
            'grid min-w-0 gap-2 border border-(--border) bg-card p-3 lg:rounded-xl',
            urgent
              ? 'max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:overflow-y-auto max-lg:max-h-[50dvh] max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))]'
              : 'rounded-xl',
          )}
        >
          {nightCall && (
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <Text className="m-0" role="status">
                {nightCall.acknowledged
                  ? 'Вы подтвердили вызов Рассказчика.'
                  : 'Рассказчик позвал вас для ночного хода.'}
              </Text>
              {!nightCall.acknowledged && (
                <Button
                  type="button"
                  variant="default"
                  className="min-h-11 max-sm:w-full"
                  disabled={disabled}
                  onClick={handleAcknowledge}
                >
                  Подтвердить вызов
                </Button>
              )}
            </div>
          )}
          {showVoteHud && <CandidateVote view={view} controls={voting} hud />}
        </div>
      )}
      <div
        className={cn(
          'min-w-0',
          communication && 'grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
        )}
      >
        <GameTable
          roomId={room.room.id}
          avatarVersions={room.avatarVersions}
          view={view}
          showPhase={compactWaiting}
          scene={!!communication}
          voting={voting}
          canDonateVote={tableActions && player?.alive === false && player.ghostVote}
        />
        {communication}
      </div>
      <div className="flex flex-wrap items-start gap-3" role="group" aria-label="Действия игрока">
        {self && (
          <PrivateCharacter
            key={self.role}
            self={self}
            players={view.players}
            userId={userId}
            roomId={room.room.id}
          />
        )}
        {playing && (
          <GameNotes key={`${userId}:${room.room.id}`} userId={userId} roomId={room.room.id} />
        )}
        {player && !finished && !view.expansionContest && (
          <>
            {(!showVoteHud || self?.dayAbility || self?.nightAction) && (
              <PlayerActions
                view={view}
                userId={userId}
                script={room.room.script}
                disabled={privateDisabled}
                error={error}
                send={send}
              />
            )}
            <Nomination view={view} userId={userId} disabled={disabled} error={error} send={send} />
          </>
        )}
        {tableActions && view.fabled?.includes('duchess') && (
          <DuchessVisit disabled={disabled} send={send} />
        )}
        {!communication && playing && self && !view.deal && (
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
