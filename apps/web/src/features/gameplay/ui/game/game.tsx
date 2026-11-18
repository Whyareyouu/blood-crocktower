'use client';

import styles from './style.module.css';
import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import type { GameView, RoomView } from '@shared/api';
import { Anchor, Button, Link, Select, Text } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { phases } from '../../lib/constants';
import { eventText } from '../../lib/helpers';
import { Change, Perform, Send } from '../../model/types';
import { ProgramTools } from '../../program-storyteller';
import { GameBallotPanel } from '../game-ballot-panel';
import { PlayerActions } from '../player-actions';
import { PrivateCharacter } from '../private-character';
import { StartPreparation } from '../start-preparation';
import { StorytellerPanel } from '../storyteller-panel';

const GamePanel = ({
  room,
  userId,
  view,
  disabled: networkDisabled,
  action,
  change,
  onView,
}: {
  room: RoomView;
  userId: string;
  view: GameView | null | undefined;
  disabled: boolean;
  action: Perform;
  change: Change;
  onView: (view: GameView | null) => void;
}) => {
  const { roleName, scriptRoles } = useRoleCatalog();

  const storyteller = room.room.mode === 'human_storyteller' && room.storytellerId === userId;
  const canStart =
    storyteller || (room.room.mode === 'program_storyteller' && room.room.creator.id === userId);
  const disabled =
    networkDisabled ||
    !!view?.recoveryPaused ||
    !!view?.arbitration?.proposals.some((proposal) => proposal.id && proposal.status === 'pending');

  const send: Send = (command) =>
    void action(async () => {
      onView(await change<GameView>(`/rooms/${room.room.id}/game/commands`, 'POST', command));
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
    <div className={styles['game-panel']} aria-labelledby="game-title">
      <div className={styles['toolbar']}>
        <Title as="h3" variant="subsection" id="game-title">
          Городская площадь
        </Title>
        <Text role="status">
          {phases[view.phase] ?? view.phase} · день {view.day}
        </Text>
      </div>
      {view.winner && (
        <Text className={styles['winner']} role="status">
          Победило {view.winner === 'good' ? 'добро' : 'зло'}.
        </Text>
      )}
      {view.recoveryPaused && (
        <div className={styles['ballot']} role="status">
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
      {room.room.mode === 'program_storyteller' && (
        <ProgramTools
          room={room}
          view={view}
          disabled={networkDisabled || !!view.recoveryPaused}
          send={send}
          userId={userId}
        />
      )}
      <ol className={styles['town-circle']} aria-label="Игроки по часовой стрелке">
        {view.players.map((p) => (
          <li key={p.id} className={p.alive ? '' : styles['dead']}>
            <span className={styles['seat-number']} aria-hidden="true">
              {p.seat + 1}
            </span>
            <strong>
              {p.name}
              {p.id === userId && ' · вы'}
            </strong>
            <span>
              {p.alive ? 'Жив' : 'Мёртв'}
              {!p.alive &&
                (p.ghostVote ? ' · посмертный голос сохранён' : ' · посмертный голос потрачен')}
              {p.travelerRole && ` · Странник: ${roleName(p.travelerRole)}`}
              {p.exiled && ' · изгнан'}
            </span>
          </li>
        ))}
      </ol>
      {view.fabled?.length ? (
        <Text>Сказочники в игре: {view.fabled.map(roleName).join(', ')}</Text>
      ) : null}
      <Text>
        {view.blockId
          ? `На плахе: ${name(view.blockId)} · ${view.blockVotes} голосов`
          : 'На плахе никого нет'}
        {view.tied ? ' · равенство голосов, казни пока нет' : ''}.
      </Text>
      {view.pending && (
        <Text role="status">
          {name(view.pending.playerId)}{' '}
          {view.pending.kind === 'slayer' ? 'заявляет выстрел в' : 'номинирует'}{' '}
          {name(view.pending.targetId)}. Рассказчик разрешает действие.
        </Text>
      )}
      {view.phase === 'fiddler' && playing && !finished && (
        <div className={styles['ballot']}>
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
      {self && <PrivateCharacter self={self} name={name} />}
      {ballot && (
        <GameBallotPanel
          ballot={ballot}
          name={name}
          playing={playing}
          finished={finished}
          disabled={disabled}
          userId={userId}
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
            <label className={styles.elementlabel}>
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
            <Text className={styles['field-help']}>
              За изгнание голосуют и живые, и мёртвые; посмертный голос не расходуется. Изгнание
              может вызвать смерть, но не считается казнью; игрок остаётся участником партии.
            </Text>
            <Button disabled={disabled || !!view.pending}>Предложить изгнание</Button>
          </Form>
        )}
      {playing && !finished && (
        <PlayerActions
          day={day}
          view={view}
          disabled={disabled}
          send={send}
          night={night}
          room={room}
          action={action}
          onView={onView}
          change={change}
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
      <details className={styles['public-history']}>
        <summary className={styles.elementsummary}>
          Публичная история партии ({view.history?.length ?? 0})
        </summary>
        <ol>
          {view.history?.map((event, i) => (
            <li key={i}>
              День {event.day}: {eventText(event, name, roleName)}
            </li>
          ))}
        </ol>
      </details>
      <Text>
        <Link href="/rules" target="_blank" rel="noreferrer">
          Справочник всех 99 персонажей и общих механик
        </Link>
      </Text>
      <details>
        <summary className={styles.elementsummary}>Способности сценария</summary>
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
    </div>
  );
};

export default GamePanel;
