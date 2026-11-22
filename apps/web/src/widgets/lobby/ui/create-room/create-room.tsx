import { useRef } from 'react';
import { CloudLightning, Flower2, MoonStar, Plus, Sparkles } from 'lucide-react';
import type { ChangeEvent, FormEvent } from 'react';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Form,
  Field,
  FieldLabel,
  FieldDescription,
  Input,
  Select,
  Text,
} from '@shared/ui';
import { useLobbyContext } from '../../model/context';

const scenarios = [
  {
    id: 'trouble_brewing',
    name: 'Тучи сгущаются',
    note: 'Для первой партии',
    description: 'Проверяйте сведения, ищите противоречия и вычисляйте Демона.',
    Icon: CloudLightning,
  },
  {
    id: 'sects_and_violets',
    name: 'Секты и Вистерии',
    note: 'Для опытных игроков',
    description: 'Меняющиеся персонажи, ложные сведения и безумие. Доверять сложнее.',
    Icon: Flower2,
  },
  {
    id: 'bad_moon_rising',
    name: 'Восход кровавой луны',
    note: 'Для опытных игроков',
    description: 'Неожиданные смерти и спасения. Разберитесь, что происходит по ночам.',
    Icon: MoonStar,
  },
  {
    id: 'experimental',
    name: 'Дополнительные персонажи',
    note: 'Для опытных игроков',
    description: 'Сыграйте с персонажами расширения и ролями из «Тучи сгущаются».',
    Icon: Sparkles,
  },
];

export const CreateRoom = () => {
  const { blocked, create, error, busy } = useLobbyContext();
  const [open, setOpen] = useClientState(false);
  const [step, setStep] = useClientState(1);
  const [mode, setMode] = useClientState('human_storyteller');
  const [visibility, setVisibility] = useClientState('public');
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  const handleOpen = (value: boolean) => {
    if (busy) return;
    setOpen(value);
    if (value) {
      setStep(1);
      setMode('human_storyteller');
      setVisibility('public');
    }
  };

  const move = (value: number) => {
    setStep(value);
    requestAnimationFrame(() => title.current?.focus());
  };

  const handleNext = () => {
    const capacity = form.current?.elements.namedItem('capacity') as HTMLInputElement | null;
    if (step === 2 && capacity && !capacity.reportValidity()) return;
    move(Math.min(3, step + 1));
  };

  const handleBack = () => move(Math.max(1, step - 1));

  const handleMode = (event: ChangeEvent<HTMLInputElement>) => setMode(event.target.value);

  const handleVisibility = (event: ChangeEvent<HTMLSelectElement>) =>
    setVisibility(event.target.value);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step < 3) {
      handleNext();
      return;
    }
    await create(event);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger render={<Button type="button" variant="default" disabled={blocked} />}>
        <Plus aria-hidden="true" />
        Создать лобби
      </DialogTrigger>
      <DialogContent className="max-w-(--content-max-width) md:max-w-5xl lg:p-10" aria-busy={busy}>
        <DialogHeader>
          <DialogTitle ref={title} tabIndex={-1}>
            Создать лобби
          </DialogTitle>
          <DialogDescription>Выберите историю и соберите компанию.</DialogDescription>
        </DialogHeader>
        <ol
          className="m-0 grid list-none grid-cols-3 gap-3 p-0 text-sm text-muted-foreground"
          aria-label="Шаги создания лобби"
        >
          {['Сценарий', 'Ведущий', 'Лобби'].map((label, index) => (
            <li
              key={label}
              aria-current={step === index + 1 ? 'step' : undefined}
              className="border-0 border-b-2 border-solid border-(--border) pb-3 aria-[current=step]:border-primary aria-[current=step]:text-foreground"
            >
              {index + 1}. {label}
            </li>
          ))}
        </ol>
        <Form ref={form} onSubmit={handleSubmit} className="grid gap-6">
          <section hidden={step !== 1} aria-label="Выбор сценария">
            <fieldset className="m-0 grid min-w-0 gap-4 border-0 p-0 sm:grid-cols-3">
              <legend className="mb-5 font-medium">Какую историю сыграем?</legend>
              {scenarios.map(({ id, name, note, description, Icon }) => (
                <label
                  key={id}
                  className="flex min-w-0 cursor-pointer flex-col gap-4 rounded-xl border border-solid border-(--border) bg-muted p-4 has-checked:border-ring has-checked:bg-secondary"
                >
                  <Icon
                    className="mx-auto my-4 size-12 text-link"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span className="text-xs text-muted-foreground">{note}</span>
                  <strong>{name}</strong>
                  <span className="grow text-sm text-muted-foreground">{description}</span>
                  <Input
                    type="radio"
                    name="script"
                    value={id}
                    defaultChecked={id === 'trouble_brewing'}
                    className="min-h-0 w-5 self-end"
                  />
                </label>
              ))}
            </fieldset>
          </section>
          <section hidden={step !== 2} className="space-y-6" aria-label="Способ ведения">
            <Field>
              <fieldset className="m-0 grid min-w-0 gap-4 border-0 p-0 sm:grid-cols-2">
                <legend className="mb-5 font-medium">Ведущий</legend>
                {Object.entries({
                  human_storyteller: 'Человек',
                  program_storyteller: 'Автоматически',
                }).map(([id, label]) => (
                  <label
                    key={id}
                    className="flex min-w-0 cursor-pointer items-start justify-between gap-4 rounded-xl border border-solid border-(--border) bg-muted p-5 has-checked:border-ring has-checked:bg-secondary"
                  >
                    <span>{label}</span>
                    <Input
                      type="radio"
                      name="mode"
                      value={id}
                      checked={mode === id}
                      onChange={handleMode}
                      className="min-h-0 w-5 shrink-0"
                    />
                  </label>
                ))}
              </fieldset>
              <FieldDescription>
                {mode === 'human_storyteller'
                  ? 'Вы ведёте партию и получаете Гримуар. Рассказчик не занимает игровое место.'
                  : 'Вы играете вместе со всеми и управляете темпом партии. Чужие роли и личные беседы вам недоступны.'}
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="create-capacity">Максимум игроков</FieldLabel>
              <Input
                id="create-capacity"
                type="number"
                name="capacity"
                min={5}
                max={mode === 'human_storyteller' ? 20 : 15}
                defaultValue={15}
                required
                aria-describedby="create-capacity-help"
              />
              <FieldDescription id="create-capacity-help">
                {mode === 'human_storyteller'
                  ? 'От 5 до 20. Для 16–20 участников потребуются Странники.'
                  : 'От 5 до 15 игроков.'}
              </FieldDescription>
            </Field>
          </section>
          <section hidden={step !== 3} className="space-y-6" aria-label="Настройки лобби">
            <Field>
              <FieldLabel htmlFor="create-name">Название лобби</FieldLabel>
              <Input
                id="create-name"
                name="name"
                required={step === 3}
                maxLength={80}
                pattern=".*\S.*"
                placeholder="Вечер во Вранском Лесу"
                aria-describedby="create-name-help"
              />
              <FieldDescription id="create-name-help">До 80 символов.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="create-visibility">Доступность лобби</FieldLabel>
              <Select id="create-visibility" value={visibility} onChange={handleVisibility}>
                <option value="public">Публичное</option>
                <option value="private">Приватное с паролем</option>
              </Select>
              <FieldDescription>
                {visibility === 'private'
                  ? 'Лобби скрыто из каталога. Для входа нужны ссылка и пароль.'
                  : 'Лобби видно в каталоге. Игроки могут присоединиться без пароля.'}
              </FieldDescription>
            </Field>
            {visibility === 'private' && (
              <Field>
                <FieldLabel htmlFor="create-room-password">Пароль лобби</FieldLabel>
                <Input
                  id="create-room-password"
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                />
                <FieldDescription>От 8 до 128 символов.</FieldDescription>
              </Field>
            )}
          </section>
          <Text role="alert" className="m-0 text-destructive">
            {error}
          </Text>
          <DialogFooter className="justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              disabled={step === 1 || busy}
            >
              Назад
            </Button>
            {step < 3 ? (
              <Button type="button" variant="default" onClick={handleNext}>
                Продолжить
              </Button>
            ) : (
              <Button type="submit" variant="default" loading={busy} disabled={blocked}>
                {busy ? 'Создаём лобби…' : 'Создать лобби'}
              </Button>
            )}
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
