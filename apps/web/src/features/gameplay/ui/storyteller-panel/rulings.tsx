import { Gavel, Hand, HeartPulse, MessageSquareLock, Shuffle, Skull, Sparkles } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useRoleCatalog } from '@entities/role';
import type { GameCommand, GamePlayer, GameView, Script, StorytellerRuling } from '@shared/api';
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

type Effect = StorytellerRuling['effect'];
type Action = Effect | 'effect' | 'custom';

export const rulingLabels: Record<Effect, string> = {
  execute: 'Казнить',
  death: 'Отметить смерть',
  revive: 'Воскресить',
  poison: 'Отравить',
  drunk: 'Опьянить',
  protect: 'Защитить',
  clear_poison: 'Снять ручное отравление',
  clear_drunk: 'Снять ручное опьянение',
  clear_protect: 'Снять ручную защиту',
  character: 'Сменить роль или сторону',
  information: 'Выдать информацию',
  note: 'Записать решение',
};

export const rulingDurations = {
  dawn: 'До рассвета',
  dusk: 'До заката',
  removed: 'До снятия',
} satisfies Record<NonNullable<StorytellerRuling['until']>, string>;

const buttons = [
  ['execute', rulingLabels.execute, Gavel],
  ['death', rulingLabels.death, Skull],
  ['revive', rulingLabels.revive, HeartPulse],
  ['effect', 'Изменить эффект', Sparkles],
  ['character', rulingLabels.character, Shuffle],
  ['information', rulingLabels.information, MessageSquareLock],
  ['custom', 'Разыграть авторскую способность', Hand],
] as const;

const timed = ['poison', 'drunk', 'protect'] as const;
const effects: Effect[] = [...timed, 'clear_poison', 'clear_drunk', 'clear_protect'];

const isNight = (view: GameView) => ['first_night', 'night'].includes(view.phase);

const available = (kind: Action, view: GameView, player: GamePlayer) => {
  if (kind === 'revive' || kind === 'death') {
    return (
      (kind === 'death' ? player.alive : !player.alive) &&
      !view.ballot &&
      !view.pending &&
      view.phase !== 'vote_preparation'
    );
  }
  if (kind !== 'execute') return true;
  return (
    !isNight(view) &&
    view.phase !== 'vote_preparation' &&
    !view.ballot &&
    !view.pending &&
    !view.history.some((event) => event.kind === 'execution' && event.day === view.day)
  );
};

type Props = { player: GamePlayer; view: GameView; script: Script; disabled: boolean; send: Send };

const RulingAction = ({
  kind,
  label,
  Icon,
  player,
  view,
  script,
  disabled,
  send,
}: Props & { kind: Action; label: string; Icon: typeof Hand }) => {
  const { scriptRoles, roleName } = useRoleCatalog();
  const [open, setOpen] = useClientState(false);
  const [effect, setEffect] = useClientState<Effect>('poison');
  const [draft, setDraft] = useClientState<GameCommand | null>(null);

  const configurable = kind === 'custom' || kind === 'effect';
  const outcome = configurable ? effect : kind;
  const temporary = timed.some((item) => item === outcome);
  const labelPlayer = `№${player.seat + 1} · ${player.name}`;
  const options =
    kind === 'custom'
      ? ([...effects, 'execute', 'death', 'revive', 'character', 'information', 'note'] as const)
      : effects;

  const handleOpen = (value: boolean) => {
    setOpen(value);
    setDraft(null);
    if (!value) setEffect('poison');
  };

  const handleEffect = (event: React.ChangeEvent<HTMLSelectElement>) =>
    setEffect(event.target.value as Effect);

  const handlePreview = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const ruling: StorytellerRuling = {
      effect: outcome,
      phase: view.phase,
      day: view.day,
      alive: player.alive,
    };
    const name = String(form.get('ability') ?? '').trim();
    const reason = String(form.get('reason') ?? '').trim();
    const text = String(form.get('information') ?? '').trim();
    if (configurable && name) ruling.name = name;
    if (temporary) ruling.until = form.get('duration') as StorytellerRuling['until'];
    if (outcome === 'execute' && player.alive) ruling.survives = form.get('result') === 'survives';
    if (outcome === 'character') {
      const role = form.get('role');
      const side = form.get('side');
      if (role) ruling.role = String(role);
      if (side === 'good' || side === 'evil') ruling.side = side;
    }
    setDraft({ kind: 'storyteller_ruling', targetId: player.id, reason, ruling, text });
  };

  const handleConfirm = () => {
    if (draft) send(draft, () => handleOpen(false));
  };

  const handleBack = () => setDraft(null);

  const publicChange = ['execute', 'death', 'revive'].includes(outcome);
  const stale =
    draft?.ruling?.phase !== view.phase ||
    draft?.ruling?.day !== view.day ||
    draft?.ruling?.alive !== player.alive;

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger
        render={
          <Button
            type="button"
            className={`justify-start text-left whitespace-normal ${kind === 'custom' ? 'col-span-full' : ''}`}
            variant={
              kind === 'execute' ? 'destructive' : kind === 'custom' ? 'secondary' : 'outline'
            }
            disabled={disabled || !available(kind, view, player)}
          />
        }
      >
        <Icon aria-hidden="true" /> {label}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{draft ? 'Предпросмотр решения' : label}</DialogTitle>
          <DialogDescription>{labelPlayer}</DialogDescription>
        </DialogHeader>
        {draft ? (
          <div className="grid min-w-0 gap-4">
            <section
              className="grid gap-2 rounded-lg border border-(--border) bg-card p-3"
              aria-label="Рассказчик"
            >
              <Text className="m-0 font-semibold text-link">Рассказчик</Text>
              <Text className="m-0">
                {draft.ruling?.name ? `${draft.ruling.name} · ` : ''}
                {rulingLabels[outcome]}
                {draft.ruling?.until
                  ? ` · ${rulingDurations[draft.ruling.until].toLowerCase()}`
                  : ''}
                {draft.ruling?.survives ? ' · игрок переживает казнь' : ''}
                {draft.ruling?.role ? ` · ${roleName(draft.ruling.role)}` : ''}
                {draft.ruling?.side ? ` · ${draft.ruling.side === 'evil' ? 'Зло' : 'Добро'}` : ''}
              </Text>
              <Text className="m-0 text-sm text-muted-foreground">{draft.reason}</Text>
            </section>
            <section
              className="grid gap-2 rounded-lg border border-(--border) bg-card p-3"
              aria-label="Площадь"
            >
              <Text className="m-0 font-semibold text-link">Площадь</Text>
              <Text className="m-0">
                {publicChange
                  ? isNight(view)
                    ? 'Изменение жизни объявляется на рассвете. Если партия завершится ночью, его покажут в итогах.'
                    : 'Будет опубликован результат после проверки игровых последствий.'
                  : 'Без публичного объявления.'}
              </Text>
            </section>
            {(outcome === 'information' || outcome === 'character') && (
              <Text className="m-0">
                {draft.text || 'Выбранный игрок узнает о смене роли или стороны лично.'}
              </Text>
            )}
            {stale && (
              <Text role="alert">
                Фаза или состояние игрока изменились. Проверьте решение заново.
              </Text>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleBack}>
                Назад
              </Button>
              <Button
                type="button"
                variant={outcome === 'execute' ? 'destructive' : 'default'}
                onClick={handleConfirm}
                disabled={disabled || stale || !available(outcome, view, player)}
              >
                Применить решение
              </Button>
            </DialogFooter>
          </div>
        ) : null}
        <Form className={draft ? 'hidden' : 'grid gap-4'} onSubmit={handlePreview}>
          {kind === 'custom' && (
            <label className="grid gap-2">
              Название способности
              <Input name="ability" maxLength={100} required placeholder="Проклятие колокола" />
            </label>
          )}
          {configurable && (
            <label className="grid gap-2">
              Игровое последствие
              <Select value={effect} onChange={handleEffect}>
                {options
                  .filter((item) => available(item, view, player))
                  .map((item) => (
                    <option value={item} key={item}>
                      {rulingLabels[item]}
                    </option>
                  ))}
              </Select>
            </label>
          )}
          {temporary && (
            <label className="grid gap-2">
              Срок эффекта
              <Select name="duration" defaultValue={isNight(view) ? 'dawn' : 'dusk'}>
                {Object.entries(rulingDurations).map(([value, title]) => (
                  <option key={value} value={value}>
                    {title}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {outcome === 'execute' && player.alive && (
            <label className="grid gap-2">
              Исход казни
              <Select name="result">
                <option value="dies">Разрешить смерть по правилам</option>
                <option value="survives">Игрок переживает казнь</option>
              </Select>
            </label>
          )}
          {outcome === 'character' && (
            <>
              <label className="grid gap-2">
                Персонаж
                <Select name="role">
                  <option value="">Оставить текущего</option>
                  {scriptRoles(script)
                    .filter(
                      (role) =>
                        !['drunk', 'lunatic', 'marionette'].includes(role.id) &&
                        role.team !== 'fabled' &&
                        role.team !== 'traveller',
                    )
                    .map((role) => (
                      <option value={role.id} key={role.id}>
                        {role.nameRu}
                      </option>
                    ))}
                </Select>
              </label>
              <label className="grid gap-2">
                Сторона
                <Select name="side">
                  <option value="">Оставить текущую</option>
                  <option value="good">Добро</option>
                  <option value="evil">Зло</option>
                </Select>
              </label>
            </>
          )}
          {outcome === 'information' && (
            <label className="grid gap-2">
              Сообщение только выбранному игроку
              <Textarea name="information" rows={3} required maxLength={2000} />
            </label>
          )}
          <label className="grid gap-2">
            Основание для закрытого журнала
            <Textarea name="reason" rows={3} required maxLength={500} />
          </label>
          <DialogFooter>
            <Button type="submit" variant="default" disabled={disabled}>
              Проверить последствия
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export const StorytellerRulings = (props: Props) => (
  <div className="grid gap-3">
    <div className="grid grid-cols-1 gap-2 min-[28rem]:grid-cols-2">
      {buttons.map(([kind, label, Icon]) => (
        <RulingAction key={kind} kind={kind} label={label} Icon={Icon} {...props} />
      ))}
    </div>
    {isNight(props.view) && (
      <Text className="m-0 text-sm text-muted-foreground">
        Казнь доступна днём. Ночную смерть объявляют на рассвете.
      </Text>
    )}
  </div>
);
