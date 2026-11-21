'use client';

import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import type { GameView, RoomView } from '@shared/api';
import { Anchor, Button, Link, Select, Text } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Change, Perform, Send } from '../../model/types';
import { ProgramClock, ProgramTools } from '../../program-storyteller';
import { GameBallotPanel } from '../game-ballot-panel';
import { PlayerActions } from '../player-actions';
import { TableAbilities } from '../public-abilities';
import { PrivateCharacter } from '../private-character';
import { StartPreparation } from '../start-preparation';
import { StorytellerPanel } from '../storyteller-panel';
import { GameResult } from '../game-result';
import { GameTable } from '../game-table/game-table';
import { Nomination } from '../nomination/nomination';
import { GameNotes } from '../game-notes/game-notes';
import { RoleDeal } from '../role-deal/role-deal';

const GamePanel = ({
  room,
  userId,
  view,
  disabled: networkDisabled,
  action,
  change,
  onView,
  compactWaiting = false,
  error,
}: {
  room: RoomView;
  userId: string;
  view: GameView | null | undefined;
  disabled: boolean;
  action: Perform;
  change: Change;
  onView: (view: GameView | null) => void;
  compactWaiting?: boolean;
  error?: string;
}) => {
  const { roleName, scriptRoles } = useRoleCatalog();

  const storyteller = room.room.mode === 'human_storyteller' && room.storytellerId === userId;
  const canStart =
    storyteller || (room.room.mode === 'program_storyteller' && room.room.creator.id === userId);
  const privateDisabled =
    networkDisabled ||
    !!view?.recoveryPaused ||
    !!view?.arbitration?.proposals.some((proposal) => proposal.id && proposal.status === 'pending');
  const disabled = privateDisabled || !!view?.arbitration?.paused;

  const send: Send = (command, onSuccess) =>
    void action(async () => {
      onView(await change<GameView>(`/rooms/${room.room.id}/game/commands`, 'POST', command));
      onSuccess?.();
    });

  if (view === undefined) return <Text role="status">Загружаем состояние партии…</Text>;
  if (!view)
    return (
      <StartPreparation
        room={room}
        canStart={canStart}
        disabled={disabled}
        action={action}
        change={change}
        onView={onView}
        compact={compactWaiting}
      />
    );

  const name = (id?: string) => view.players.find((p) => p.id === id)?.name ?? '—';

  const playing = view.players.some((p) => p.id === userId && !p.exiled);
  const finished = !!view.winner;
  const night = view.phase === 'night' || view.phase === 'first_night';
  const day = ['day', 'nominations', 'voting', 'execution'].includes(view.phase);
  const publicVoudon = view.players.some(
    (p) => p.travelerRole === 'voudon' && p.alive && !p.exiled,
  );
  const ballot = view.ballot;
  const self = view.self;

  const handleExile = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    send({ kind: 'exile', targetId: String(new FormData(e.currentTarget).get('target')) });
  };

  const handleResumeRecovery = () => send({ kind: 'resume' });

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
          {canStart && (
            <Button disabled={networkDisabled} onClick={handleResumeRecovery}>
              Продолжить восстановленную партию
            </Button>
          )}
        </div>
      )}
      {!storyteller && <GameTable view={view} showPhase={compactWaiting} />}
      {view.arbitration?.timer && (
        <ProgramClock view={view} userId={userId} disabled={disabled} send={send} />
      )}
      {!compactWaiting && view.deal && (
        <RoleDeal view={view} userId={userId} send={send} disabled={disabled} error={error} />
      )}
      {view.fabled?.length ? (
        <Text>Сказочники в игре: {view.fabled.map(roleName).join(', ')}</Text>
      ) : null}
      {(storyteller && view.blockId) || view.tied ? (
        <Text>
          {view.tied
            ? 'Равенство голосов, казни пока нет.'
            : `На плахе: ${name(view.blockId)} · ${view.blockVotes} голосов.`}
        </Text>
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
      <div className="flex flex-wrap items-start gap-3" role="group" aria-label="Личные действия">
        {self && <PrivateCharacter key={self.role} self={self} name={name} />}
        {playing && <GameNotes />}
        {self && playing && !finished && (
          <div className={night ? 'sm:ms-auto' : undefined}>
            <PlayerActions
              key={night ? 'night' : 'day'}
              view={view}
              userId={userId}
              script={room.room.script}
              night={night}
              disabled={privateDisabled}
              error={error}
              send={send}
            />
          </div>
        )}
        {playing && !finished && view.phase === 'nominations' && (
          <Nomination view={view} userId={userId} disabled={disabled} send={send} />
        )}
      </div>
      {playing && day && !finished && (
        <TableAbilities view={view} disabled={disabled} send={send} />
      )}
      {ballot && !finished && (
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
          storyteller={storyteller}
        />
      )}
      {playing &&
        !finished &&
        day &&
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
        <ProgramTools
          userId={userId}
          view={view}
          disabled={networkDisabled || !!view.recoveryPaused}
          send={send}
        />
      )}
      {storyteller && view.grimoire && (
        <StorytellerPanel
          view={view}
          room={room}
          disabled={disabled}
          send={send}
          name={name}
          finished={finished}
          night={night}
        />
      )}
      {storyteller && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-link">Публичная площадь</summary>
          <GameTable view={view} />
        </details>
      )}

      <Text>
        <Link href="/rules" target="_blank" rel="noreferrer">
          Справочник всех 99 персонажей и общих механик
        </Link>
      </Text>
      <details>
        <summary className="min-h-11 cursor-pointer py-2 text-link">Способности сценария</summary>
        <dl>
          {scriptRoles(room.room.script).map((role) => (
            <div key={role.id}>
              <dt>
                <Anchor href={role.source.url} target="_blank" rel="noreferrer">
                  {role.nameRu}
                </Anchor>
              </dt>
              <dd>{role.abilityRu}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
};

export default GamePanel;
