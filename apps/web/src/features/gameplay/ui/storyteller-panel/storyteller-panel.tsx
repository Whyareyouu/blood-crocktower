import { BookOpen, Hand, Moon } from 'lucide-react';
import { useRef } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import { useRoleCatalog } from '@entities/role';
import type { GameView, RoomView } from '@shared/api';
import { useClientState } from '@shared/model';
import { Button, Select, Tabs, TabsContent, TabsList, TabsTrigger, Text, Title } from '@shared/ui';
import { bindGameCommands, type GameCommandConnection } from '../../model/game-commands';
import type { Send } from '../../model/types';
import { GrimoirePlayers } from '../grimoire-players';
import { InformationList } from '../information-list';
import { PrivateReminders } from '../private-reminders';
import { Setup } from '../setup';
import { StorytellerTools } from '../storyteller-tools';
import {
  StorytellerHandoff,
  StorytellerJournal,
  StorytellerNotebook,
  StorytellerPace,
} from './desk-tools';
import { StorytellerPhaseRail, StorytellerRound } from './round';
import { StorytellerRulings } from './rulings';

const interactivePhases = [
  'first_night',
  'night',
  'day',
  'nominations',
  'vote_preparation',
  'voting',
  'execution',
];

const tabClass = 'basis-0 px-1 text-xs';

export const StorytellerPanel = ({
  view,
  room,
  connection,
  error,
  communication,
  publicArea,
}: {
  view: GameView;
  room: RoomView;
  connection: GameCommandConnection;
  error?: string;
  communication: ReactNode;
  publicArea: ReactNode;
}) => {
  const { roleName } = useRoleCatalog();
  const [tab, setTab] = useClientState('round');
  const [selectedId, setSelectedId] = useClientState('');
  const deskHeading = useRef<HTMLHeadingElement>(null);

  const grimoire = view.grimoire;
  if (!grimoire) return null;

  const { send, playDisabled } = bindGameCommands(room.room.id, view, connection);
  const finished = !!view.winner;
  const disabled = playDisabled || finished;
  const night = ['first_night', 'night'].includes(view.phase);
  const awaitingSetup =
    view.phase === 'preparation' && grimoire.players.some((player) => !player.role);
  const canEditSetup =
    view.phase === 'role_deal' && Object.keys(view.deal?.taken ?? {}).length === 0;
  const current = night ? grimoire.nightQueue?.[grimoire.nightIndex] : undefined;
  const selected =
    grimoire.players.find((player) => player.id === selectedId && !player.exiled) ??
    grimoire.players.find((player) => player.id === current?.playerId && !player.exiled) ??
    grimoire.players.find((player) => !player.exiled);

  const name = (id?: string) => view.players.find((player) => player.id === id)?.name ?? '—';

  const canRule =
    !!view.manualRulings && interactivePhases.includes(view.phase) && !view.expansionContest;
  const privateDisabled = connection.disabled || !!view.recoveryPaused || finished;

  const handleTab = (value: unknown) => setTab(String(value));

  const openDecisions = () => {
    setTab('rulings');
    deskHeading.current?.focus();
  };

  const openRound = () => {
    setTab('round');
    deskHeading.current?.focus();
  };

  const handlePlayer = (id: string) => {
    setSelectedId(id);
    openDecisions();
  };

  const handleSelected = (event: ChangeEvent<HTMLSelectElement>) =>
    setSelectedId(event.currentTarget.value);

  const handleRules = () => send({ kind: 'storyteller_rules', yes: !view.manualRulings });

  const handleSetup: Send = (command) => send(command, () => deskHeading.current?.focus());

  return (
    <div className="grid min-w-0 gap-4">
      <StorytellerPhaseRail view={view} />
      {error && (
        <Text role="alert" className="m-0 text-destructive">
          {error}
        </Text>
      )}
      {view.recoveryPaused && (
        <Text role="status" className="m-0 rounded-lg border border-(--border) bg-card p-3">
          Партия восстановлена после перезапуска. Продолжите её из панели управления темпом.
        </Text>
      )}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,29%)]">
        <div className="grid min-w-0 gap-4">
          <GrimoirePlayers
            grimoire={grimoire}
            selected={tab === 'rulings' ? selected?.id : undefined}
            onSelect={handlePlayer}
            action={
              <Button
                type="button"
                variant="outline"
                className="text-link"
                onClick={openDecisions}
                disabled={!selected}
              >
                <Hand aria-hidden="true" /> Ручное решение
              </Button>
            }
          >
            {current && (
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-(--border) bg-muted px-4 py-3">
                <Text className="m-0 flex min-w-0 items-center gap-2 text-sm">
                  <Moon className="size-4 shrink-0 text-link" aria-hidden="true" />
                  <span className="wrap-anywhere">
                    Ночной ход · {name(current.playerId)} · {roleName(current.role)}
                  </span>
                </Text>
                <Button type="button" variant="ghost" className="lg:hidden" onClick={openRound}>
                  К ночной очереди
                </Button>
              </div>
            )}
          </GrimoirePlayers>
          {!finished && <StorytellerPace view={view} send={send} disabled={connection.disabled} />}
          <details
            className="min-w-0 rounded-xl border border-(--border) bg-card p-4"
            open={finished || undefined}
          >
            <summary className="min-h-11 cursor-pointer py-2 text-link">Публичная площадь</summary>
            {publicArea}
          </details>
        </div>
        <aside
          className="grid min-w-0 gap-4 rounded-xl border border-(--border) bg-card p-4"
          aria-labelledby="storyteller-desk-title"
        >
          <div className="flex min-w-0 items-start justify-between gap-3">
            <Title
              as="h3"
              variant="section"
              id="storyteller-desk-title"
              ref={deskHeading}
              tabIndex={-1}
              className="m-0 font-heading wrap-anywhere"
            >
              Стол Рассказчика
            </Title>
            <BookOpen aria-hidden="true" className="size-5 shrink-0 text-link" />
          </div>
          <Tabs value={tab} onValueChange={handleTab}>
            <TabsList variant="line" className="gap-x-1 gap-y-0 p-0" aria-label="Стол Рассказчика">
              <TabsTrigger value="round" className={tabClass}>
                Партия
              </TabsTrigger>
              <TabsTrigger value="rulings" className={tabClass}>
                Решения
              </TabsTrigger>
              <TabsTrigger value="tools" className={tabClass}>
                Инструменты
              </TabsTrigger>
              <TabsTrigger value="journal" className={tabClass}>
                Журнал
              </TabsTrigger>
              <TabsTrigger value="private" className={tabClass}>
                Личное
              </TabsTrigger>
            </TabsList>
            <TabsContent value="round">
              {awaitingSetup ? (
                <Setup
                  view={view}
                  grimoire={grimoire}
                  script={room.room.script}
                  disabled={disabled}
                  send={handleSetup}
                  submitLabel="Сохранить состав и открыть раздачу"
                />
              ) : (
                <StorytellerRound view={view} grimoire={grimoire} send={send} disabled={disabled} />
              )}
            </TabsContent>
            <TabsContent value="rulings" className="grid gap-3">
              <label className="grid gap-2 rounded-lg border border-(--border) bg-secondary p-3 text-sm">
                Выбранный игрок
                <Select value={selected?.id ?? ''} onChange={handleSelected}>
                  {grimoire.players
                    .filter((player) => !player.exiled)
                    .map((player) => (
                      <option key={player.id} value={player.id}>
                        №{player.seat + 1} · {player.name}
                      </option>
                    ))}
                </Select>
              </label>
              {selected && (
                <StorytellerNotebook
                  key={`marker:${selected.id}`}
                  marker={selected}
                  initial={grimoire.desk?.markers?.[selected.id] ?? ''}
                  send={send}
                  disabled={privateDisabled}
                />
              )}
              {canRule && selected ? (
                <StorytellerRulings
                  key={`rulings:${selected.id}`}
                  player={selected}
                  view={view}
                  script={room.room.script}
                  send={send}
                  disabled={disabled}
                />
              ) : (
                <Text className="m-0 text-sm text-muted-foreground">
                  {view.manualRulings
                    ? 'Ручные исключения доступны во время дневных и ночных этапов.'
                    : 'Ручные исключения задаются в инструментах до раздачи ролей.'}
                </Text>
              )}
            </TabsContent>
            <TabsContent value="tools" className="grid gap-4">
              {(awaitingSetup || canEditSetup) && (
                <div className="grid gap-3 rounded-lg border border-(--border) bg-secondary p-3">
                  <Text className="m-0 text-sm">
                    Ручные исключения позволяют отдельно разрешать казнь, воскрешение и авторские
                    способности. Участники видят, включён ли этот режим.
                  </Text>
                  <Button
                    type="button"
                    variant="outline"
                    aria-pressed={!!view.manualRulings}
                    onClick={handleRules}
                    disabled={disabled}
                  >
                    {view.manualRulings
                      ? 'Выключить ручные исключения'
                      : 'Разрешить ручные исключения'}
                  </Button>
                </div>
              )}
              {canEditSetup && (
                <details>
                  <summary className="min-h-11 cursor-pointer py-2 text-link">
                    Расклад, блефы и ложная цель
                  </summary>
                  <Setup
                    key={grimoire.players.map((player) => `${player.id}:${player.role}`).join(',')}
                    view={view}
                    grimoire={grimoire}
                    script={room.room.script}
                    disabled={disabled}
                    send={send}
                  />
                </details>
              )}
              {!finished && (
                <StorytellerTools
                  view={view}
                  script={room.room.script}
                  disabled={disabled}
                  send={send}
                />
              )}
              <PrivateReminders grimoire={grimoire} name={name} />
              {!finished && (
                <StorytellerHandoff
                  roomId={room.room.id}
                  login={grimoire.desk?.handoffLogin}
                  paused={!!view.storytellerPaused}
                  send={send}
                  disabled={privateDisabled}
                />
              )}
            </TabsContent>
            <TabsContent value="journal" className="grid gap-4">
              <StorytellerJournal
                desk={grimoire.desk}
                players={grimoire.players}
                send={send}
                disabled={privateDisabled}
              />
              <details>
                <summary className="min-h-11 cursor-pointer py-2 text-link">
                  Выданная информация
                </summary>
                {Object.entries(grimoire.information ?? {}).map(([id, information]) => (
                  <div key={id} className="min-w-0 wrap-anywhere">
                    <Title as="h4" variant="subtitle">
                      {name(id)}
                    </Title>
                    <InformationList information={information} name={name} />
                  </div>
                ))}
              </details>
            </TabsContent>
            <TabsContent value="private" className="grid gap-4">
              <StorytellerNotebook
                initial={grimoire.desk?.notes ?? ''}
                send={send}
                disabled={privateDisabled}
              />
              {communication}
            </TabsContent>
          </Tabs>
        </aside>
      </div>
    </div>
  );
};
