import { BookOpen, Pause, Play, Tag, Timer, UserRoundCog } from 'lucide-react';
import type { SubmitEvent } from 'react';
import type { GameCommand, GamePlayer, GameView, StorytellerDesk } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Form,
  Input,
  Select,
  Text,
  Textarea,
} from '@shared/ui';
import type { Send } from '../../model/types';
import { useDeadlineClock } from '../../program-storyteller';
import { rulingLabels } from './rulings';

type Controls = { send: Send; disabled: boolean };

export const StorytellerClock = ({
  timer,
}: {
  timer: NonNullable<GameView['storytellerTimer']>;
}) => {
  const remaining = useDeadlineClock(timer.expiresAt, timer.serverTime, !!timer.expiresAt);

  return (
    <Text className="m-0 flex items-center gap-2 text-link tabular-nums" role="timer">
      <Timer aria-hidden="true" className="size-4 shrink-0" />
      {timer.expiresAt
        ? remaining > 0
          ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`
          : 'Время этапа истекло'
        : 'Таймер на паузе'}
    </Text>
  );
};

export const StorytellerPace = ({ view, send, disabled }: Controls & { view: GameView }) => {
  const [pauseOpen, setPauseOpen] = useClientState(false);
  const [timerOpen, setTimerOpen] = useClientState(false);

  const handlePause = () => send({ kind: 'storyteller_pause' }, () => setPauseOpen(false));

  const handleResume = () => send({ kind: view.recoveryPaused ? 'resume' : 'storyteller_resume' });

  const handleTimer = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const number = Number(new FormData(event.currentTarget).get('seconds'));
    send({ kind: 'storyteller_timer', number }, () => setTimerOpen(false));
  };

  const canTime = [
    'first_night',
    'night',
    'day',
    'nominations',
    'voting',
    'vote_preparation',
    'execution',
  ].includes(view.phase);

  return (
    <section
      className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-(--border) bg-card p-4"
      aria-label="Управление темпом"
    >
      <div className="grid min-w-0 gap-1">
        <Text className="m-0 font-semibold">Управление темпом</Text>
        {view.storytellerTimer && <StorytellerClock timer={view.storytellerTimer} />}
      </div>
      <div className="flex flex-wrap gap-2">
        {canTime && (
          <Dialog open={timerOpen} onOpenChange={setTimerOpen}>
            <DialogTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  disabled={disabled || view.recoveryPaused}
                />
              }
            >
              <Timer aria-hidden="true" /> Таймер
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Таймер этапа</DialogTitle>
                <DialogDescription>
                  Остаток времени виден участникам. Рассказчик завершает этап вручную.
                </DialogDescription>
              </DialogHeader>
              <Form className="grid gap-4" onSubmit={handleTimer}>
                <label className="grid gap-2">
                  Длительность
                  <Select
                    name="seconds"
                    defaultValue={String(view.storytellerTimer?.durationSeconds ?? 300)}
                  >
                    <option value={60}>1 минута</option>
                    <option value={180}>3 минуты</option>
                    <option value={300}>5 минут</option>
                    <option value={600}>10 минут</option>
                    <option value={900}>15 минут</option>
                    <option value={0}>Убрать таймер</option>
                  </Select>
                </label>
                <DialogFooter>
                  <Button type="submit" variant="default" disabled={disabled}>
                    Сохранить таймер
                  </Button>
                </DialogFooter>
              </Form>
            </DialogContent>
          </Dialog>
        )}
        {view.storytellerPaused || view.recoveryPaused ? (
          <Button type="button" variant="default" disabled={disabled} onClick={handleResume}>
            <Play aria-hidden="true" />{' '}
            {view.recoveryPaused ? 'Продолжить восстановленную партию' : 'Продолжить партию'}
          </Button>
        ) : (
          <Dialog open={pauseOpen} onOpenChange={setPauseOpen}>
            <DialogTrigger render={<Button type="button" variant="outline" disabled={disabled} />}>
              <Pause aria-hidden="true" /> Техническая пауза
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Поставить партию на паузу?</DialogTitle>
                <DialogDescription>
                  Текущий этап и остаток времени сохранятся. Участники увидят паузу.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" variant="default" disabled={disabled} onClick={handlePause}>
                  Поставить на паузу
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </section>
  );
};

export const StorytellerNotebook = ({
  marker,
  initial,
  send,
  disabled,
}: Controls & { marker?: GamePlayer; initial: string }) => {
  const [open, setOpen] = useClientState(false);

  const handleSave = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get('note') ?? '');
    send(
      { kind: marker ? 'storyteller_marker' : 'storyteller_notes', targetId: marker?.id, text },
      () => setOpen(false),
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" disabled={disabled} />}>
        {marker ? <Tag aria-hidden="true" /> : <BookOpen aria-hidden="true" />}
        {marker ? 'Редактировать метку' : 'Закрытый блокнот'}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {marker ? `Служебная метка · ${marker.name}` : 'Закрытый блокнот'}
          </DialogTitle>
          <DialogDescription>Запись хранится в Гримуаре этой партии.</DialogDescription>
        </DialogHeader>
        <Form className="grid gap-4" onSubmit={handleSave}>
          <label className="grid gap-2">
            {marker ? 'Текст метки' : 'Заметки о партии'}
            <Textarea
              name="note"
              defaultValue={initial}
              rows={marker ? 3 : 8}
              maxLength={marker ? 240 : 4000}
            />
          </label>
          <DialogFooter>
            <Button type="submit" variant="default" disabled={disabled}>
              Сохранить
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

const journalLabels: Record<string, string> = {
  ...rulingLabels,
  configure: 'Расклад настроен',
  advance: 'Этап завершён',
  night_resolve: 'Ночной ход разрешён',
  count_vote: 'Голос подсчитан',
  resolve_nomination: 'Номинация разрешена',
  resolve_slayer: 'Выстрел разрешён',
  storyteller_correct: 'Уточнение решения',
  traveler_action: 'Способность Странника',
  fabled_action: 'Способность Сказочника',
  resolve_ability: 'Ответ на способность',
  fiddler_resolve: 'Итог Скрипача',
  reaction: 'Реакция персонажа',
  madness: 'Проверка помешательства',
  bmr_resolve: 'Решение о смерти',
  expansion_resolve: 'Решение по дополнительному персонажу',
  abnormal: 'Результат для Математика',
  arbitrary_deaths: 'Смерти после создания Демона',
};

export const StorytellerJournal = ({
  desk,
  players,
  send,
  disabled,
}: Controls & { desk?: StorytellerDesk; players: GamePlayer[] }) => {
  const [open, setOpen] = useClientState(false);
  const [correction, setCorrection] = useClientState<GameCommand | null>(null);

  const journal = desk?.journal ?? [];

  const handleOpen = (value: boolean) => {
    setOpen(value);
    setCorrection(null);
  };

  const handleCorrection = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setCorrection({
      kind: 'storyteller_correct',
      number: Number(data.get('entry')),
      reason: String(data.get('reason') ?? '').trim(),
      targetId: String(data.get('target') ?? ''),
      text: String(data.get('message') ?? '').trim(),
    });
  };

  const handleConfirm = () => {
    if (correction) send(correction, () => handleOpen(false));
  };

  const handleBack = () => setCorrection(null);

  return (
    <div className="grid gap-4">
      {journal.length === 0 ? (
        <Text className="m-0">Решений пока нет.</Text>
      ) : (
        <ol className="m-0 grid list-none gap-3 p-0" aria-label="Закрытый журнал решений">
          {journal
            .slice()
            .reverse()
            .map((entry) => (
              <li
                key={entry.id}
                className="grid gap-1 border-b border-(--border) pb-2 wrap-anywhere"
              >
                <Text className="m-0 text-xs text-muted-foreground">
                  №{entry.id} · День {entry.day}
                </Text>
                <Text className="m-0 font-semibold">
                  {entry.name ? `${entry.name} · ` : ''}
                  {journalLabels[entry.kind] ?? entry.kind}
                  {entry.corrects ? ` · запись №${entry.corrects}` : ''}
                </Text>
                {entry.targetId && (
                  <Text className="m-0 text-sm">
                    {players.find((p) => p.id === entry.targetId)?.name}
                  </Text>
                )}
                {entry.reason && <Text className="m-0 text-sm">{entry.reason}</Text>}
                {entry.outcome && (
                  <Text className="m-0 text-sm text-link">
                    {{ death: 'Игрок погиб', revived: 'Игрок воскрес', execution: 'Казнь учтена' }[
                      entry.outcome
                    ] ?? entry.outcome}
                  </Text>
                )}
              </li>
            ))}
        </ol>
      )}
      <Dialog open={open} onOpenChange={handleOpen}>
        <DialogTrigger
          render={<Button type="button" variant="outline" disabled={disabled || !journal.length} />}
        >
          Уточнить решение
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{correction ? 'Предпросмотр уточнения' : 'Уточнить решение'}</DialogTitle>
            <DialogDescription>
              Уточнение добавится отдельной записью. Вы можете отправить его выбранному игроку.
            </DialogDescription>
          </DialogHeader>
          {correction && (
            <div className="grid gap-3">
              <Text className="m-0">
                В закрытый журнал к записи №{correction.number} добавится «{correction.reason}».
              </Text>
              {correction.text &&
                (correction.targetId ? (
                  <Text className="m-0">
                    Личное сообщение получит{' '}
                    {players.find((player) => player.id === correction.targetId)?.name} · «
                    {correction.text}».
                  </Text>
                ) : (
                  <Text className="m-0 text-destructive" role="alert">
                    Выберите получателя текста или оставьте поле сообщения пустым.
                  </Text>
                ))}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={handleBack}>
                  Назад
                </Button>
                <Button
                  type="button"
                  variant="default"
                  disabled={
                    disabled || !correction.reason || (!!correction.text && !correction.targetId)
                  }
                  onClick={handleConfirm}
                >
                  Зафиксировать уточнение
                </Button>
              </DialogFooter>
            </div>
          )}
          <Form className={correction ? 'hidden' : 'grid gap-4'} onSubmit={handleCorrection}>
            <label className="grid gap-2">
              Запись журнала
              <Select name="entry" defaultValue={journal.at(-1)?.id}>
                {journal
                  .slice()
                  .reverse()
                  .map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      №{entry.id} · {entry.name ?? journalLabels[entry.kind] ?? entry.kind}
                    </option>
                  ))}
              </Select>
            </label>
            <label className="grid gap-2">
              Основание <Textarea name="reason" maxLength={500} required rows={3} />
            </label>
            <label className="grid gap-2">
              Получатель уточнения
              <Select name="target">
                <option value="">Только закрытый журнал</option>
                {players.map((player) => (
                  <option value={player.id} key={player.id}>
                    {player.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="grid gap-2">
              Текст для игрока <Textarea name="message" maxLength={2000} rows={3} />
            </label>
            <DialogFooter>
              <Button type="submit" variant="default" disabled={disabled}>
                Проверить уточнение
              </Button>
            </DialogFooter>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export const StorytellerHandoff = ({
  roomId,
  login,
  paused,
  send,
  disabled,
}: Controls & { roomId: string; login?: string; paused: boolean }) => {
  const [open, setOpen] = useClientState(false);

  const handleInvite = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get('login') ?? '').trim();
    send({ kind: 'storyteller_invite', text });
  };

  const handleCancel = () => send({ kind: 'storyteller_cancel_invite' }, () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" disabled={disabled} />}>
        <UserRoundCog aria-hidden="true" /> Передать ведение
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Передать ведение</DialogTitle>
          <DialogDescription>
            {paused
              ? 'Новый Рассказчик получает Гримуар после подтверждения. Назначение доступно человеку без места в партии.'
              : 'Поставьте партию на техническую паузу перед передачей ведения.'}
          </DialogDescription>
        </DialogHeader>
        {paused &&
          (login ? (
            <div className="grid gap-3">
              <Text role="status" className="m-0">
                Ожидаем подтверждение от {login}.
              </Text>
              <Text className="m-0">Передайте адрес приглашения человеку, которого указали.</Text>
              <Input
                aria-label="Адрес приглашения"
                readOnly
                value={`${typeof window === 'undefined' ? '' : window.location.origin}/#storyteller/${roomId}`}
              />
              <Button type="button" variant="outline" onClick={handleCancel}>
                Отозвать приглашение
              </Button>
            </div>
          ) : (
            <Form className="grid gap-4" onSubmit={handleInvite}>
              <label className="grid gap-2">
                Имя аккаунта <Input name="login" maxLength={32} required />
              </label>
              <DialogFooter>
                <Button type="submit" variant="default" disabled={disabled}>
                  Создать приглашение
                </Button>
              </DialogFooter>
            </Form>
          ))}
      </DialogContent>
    </Dialog>
  );
};
