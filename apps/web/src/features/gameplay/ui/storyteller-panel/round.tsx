import { Bell, Check, Moon, Sun, Sunrise, Sunset, Vote } from 'lucide-react';
import { useRoleCatalog } from '@entities/role';
import type { GameGrimoire, GameView } from '@shared/api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Text,
  Title,
} from '@shared/ui';
import { gamePhaseLabel, nextPhase } from '../../lib/constants';
import type { Send } from '../../model/types';
import { NightResolution } from '../night-resolution';
import { CandidateRound } from '../game-table/candidate-round';
import { CandidateVote } from '../game-table/candidate-vote';
import { RegistrationForm } from '../registration-form';

const stages = [
  { name: 'Ночь', Icon: Moon, phases: ['first_night', 'night'] },
  { name: 'Рассвет', Icon: Sunrise, phases: ['dawn'] },
  { name: 'День', Icon: Sun, phases: ['day', 'nominations', 'nomination_pending'] },
  { name: 'Голосование', Icon: Vote, phases: ['vote_preparation', 'voting', 'execution'] },
  { name: 'Закат', Icon: Sunset, phases: ['dusk'] },
];

export const StorytellerPhaseRail = ({ view }: { view: GameView }) => {
  const current = stages.findIndex(({ phases }) => phases.includes(view.phase));

  return (
    <ol
      className="m-0 grid list-none grid-cols-5 overflow-hidden rounded-lg border border-(--border) bg-card p-0"
      aria-label="Этапы раунда"
    >
      {stages.map(({ name, Icon }, index) => {
        const Mark = current > index ? Check : Icon;

        return (
          <li
            key={name}
            aria-current={current === index ? 'step' : undefined}
            className="flex min-w-0 flex-col items-center justify-center gap-1 border-e border-(--border) px-1 py-2 text-center text-xs text-muted-foreground wrap-anywhere last:border-e-0 sm:flex-row sm:gap-2 aria-[current=step]:bg-(--surface-selected) aria-[current=step]:font-semibold aria-[current=step]:text-link"
          >
            <Mark className="size-4 shrink-0" aria-hidden="true" />
            <span>
              {name === 'Голосование' ? (
                <>
                  <span className="sm:hidden">Голоса</span>
                  <span className="hidden sm:inline">{name}</span>
                </>
              ) : (
                name
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export const StorytellerRound = ({
  view,
  grimoire,
  send,
  disabled,
}: {
  view: GameView;
  grimoire: GameGrimoire;
  send: Send;
  disabled: boolean;
}) => {
  const { roleName } = useRoleCatalog();

  const night = ['first_night', 'night'].includes(view.phase);
  const queue = grimoire.nightQueue ?? [];
  const current = night ? queue[grimoire.nightIndex] : undefined;
  const automatic = grimoire.nightChoice?.automatic === true;

  const person = (id?: string) => view.players.find((p) => p.id === id);

  const call = grimoire.desk?.nightCall;
  const ballot = view.ballot;
  const countVote = ballot && (!view.candidateVoting || ballot.kind === 'exile');
  const advanceLabel =
    view.phase === 'day' && view.candidateVoting
      ? 'Завершить обсуждение'
      : view.phase === 'execution' && view.blockId && !view.tied
        ? 'Провести казнь по итогам голосования'
        : nextPhase[view.phase];

  const handleAdvance = () => send({ kind: 'advance' });

  const handleCount = () => send({ kind: 'count_vote' });

  const handleCall = () => {
    if (current)
      send({ kind: 'storyteller_call', targetId: current.playerId, number: grimoire.nightIndex });
  };

  const resolve = view.pending;

  return (
    <div className="grid gap-4">
      <section className="grid min-w-0 gap-2 rounded-lg border border-(--border) bg-secondary p-3">
        <Text className="m-0 text-xs text-muted-foreground">Текущий этап</Text>
        <Title as="h4" variant="subtitle" className="m-0">
          {gamePhaseLabel(view.phase, view.day)}
        </Title>
        {view.phase === 'role_deal' && view.deal && (
          <Text className="m-0 text-sm" role="status">
            Карты выбрали {Object.keys(view.deal.taken).length} из {view.deal.total}.
          </Text>
        )}
        {view.phase === 'execution' && view.blockId && !view.tied && (
          <Text className="m-0 text-sm">
            На плахе {person(view.blockId)?.name} · голосов {view.blockVotes}.
          </Text>
        )}
        {view.storytellerPaused && (
          <Text className="m-0 text-sm" role="status">
            Техническая пауза. Текущий шаг сохранён.
          </Text>
        )}
      </section>
      {view.voteTimer && (
        <>
          <CandidateRound view={view} />
          <CandidateVote view={view} />
        </>
      )}
      {night && queue.length > 0 && (
        <ol className="m-0 grid list-none gap-1 p-0" aria-label="Закрытая ночная очередь">
          {queue.map((step, index) => {
            const player = person(step.playerId);
            const done = index < grimoire.nightIndex;
            const active = index === grimoire.nightIndex;

            return (
              <li
                key={`${step.playerId}:${step.role}:${index}`}
                aria-current={active ? 'step' : undefined}
                className="flex min-w-0 flex-wrap items-start justify-between gap-2 border-b border-(--border) py-2 text-sm aria-[current=step]:text-link"
              >
                <span className="flex min-w-0 items-start gap-2 wrap-anywhere">
                  {done ? (
                    <Check className="size-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Moon className="size-4 shrink-0" aria-hidden="true" />
                  )}
                  {player ? `№${player.seat + 1} · ${player.name} · ` : ''}
                  {roleName(step.role)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {done ? 'Готово' : active ? 'Сейчас' : 'В очереди'}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {current && (
        <div className="grid gap-2">
          <Text className="m-0 text-sm" role="status">
            {automatic
              ? 'Ход завершится автоматически после выбора игрока.'
              : 'Для завершения хода требуется решение Рассказчика.'}
          </Text>
          <Dialog key={`${view.day}:${grimoire.nightIndex}`}>
            <DialogTrigger
              render={
                <Button
                  type="button"
                  variant={automatic ? 'outline' : 'default'}
                  disabled={disabled}
                />
              }
            >
              {automatic ? 'Разрешить ход вручную' : 'Разрешить ночной ход'}
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Ночное решение</DialogTitle>
                <DialogDescription>Укажите результат текущей способности.</DialogDescription>
              </DialogHeader>
              <NightResolution view={view} grimoire={grimoire} disabled={disabled} send={send} />
            </DialogContent>
          </Dialog>
          <Button type="button" variant="outline" disabled={disabled} onClick={handleCall}>
            <Bell aria-hidden="true" /> {call ? 'Повторить вызов' : 'Позвать игрока'}
          </Button>
          {call && (
            <Text className="m-0 text-sm text-link" role="status">
              {call.acknowledged
                ? 'Игрок подтвердил вызов.'
                : 'Сигнал отправлен. Ожидаем подтверждение.'}
            </Text>
          )}
        </div>
      )}
      {night && !current && (
        <Text className="m-0 text-sm" role="status">
          Ночная очередь завершена.
        </Text>
      )}
      {resolve && (
        <Dialog key={`${resolve.kind}:${resolve.playerId}:${resolve.targetId}`}>
          <DialogTrigger render={<Button type="button" variant="default" disabled={disabled} />}>
            Разрешить публичную заявку
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Публичная заявка</DialogTitle>
              <DialogDescription>
                {person(resolve.playerId)?.name} → {person(resolve.targetId)?.name}
              </DialogDescription>
            </DialogHeader>
            <RegistrationForm
              view={view}
              grimoire={grimoire}
              disabled={disabled}
              send={send}
              kind={resolve.kind === 'slayer' ? 'resolve_slayer' : 'resolve_nomination'}
              title={
                resolve.kind === 'slayer' ? 'Разрешить публичный выстрел' : 'Разрешить номинацию'
              }
            />
          </DialogContent>
        </Dialog>
      )}
      {countVote && !view.winner && (
        <Button type="button" variant="default" disabled={disabled} onClick={handleCount}>
          Подсчитать следующий голос
        </Button>
      )}
      {!view.winner &&
        !view.expansionContest &&
        !resolve &&
        !current &&
        !ballot &&
        advanceLabel && (
          <Button type="button" variant="default" disabled={disabled} onClick={handleAdvance}>
            {advanceLabel}
          </Button>
        )}
    </div>
  );
};
