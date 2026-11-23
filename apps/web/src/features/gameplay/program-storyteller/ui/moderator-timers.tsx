import { useController, useForm } from 'react-hook-form';
import type { GameProgramDurations } from '@shared/api';
import { Button, Form, Slider, Text, Title } from '@shared/ui';
import type { Send } from '../model/types';

export const ModeratorTimers = ({
  durations,
  disabled,
  send,
}: {
  durations: GameProgramDurations;
  disabled: boolean;
  send: Send;
}) => {
  const methods = useForm<GameProgramDurations>({ defaultValues: durations });
  const { field: discussion } = useController({
    control: methods.control,
    name: 'discussionMinutes',
  });
  const { field: night } = useController({ control: methods.control, name: 'nightTurnSeconds' });

  const handleSave = () => send({ kind: 'program_timer', durations: methods.getValues() });

  return (
    <section
      className="grid gap-3 border-t border-(--border) pt-4"
      aria-labelledby="program-timers"
    >
      <Title as="h3" variant="subtitle" id="program-timers">
        Время партии
      </Title>
      <Form methods={methods} onSubmit={handleSave} className="grid gap-2">
        <Slider
          label="Дневное обсуждение"
          unit="мин"
          min={15}
          max={30}
          step={1}
          value={discussion.value}
          onValueChange={discussion.onChange}
          onBlur={discussion.onBlur}
          inputRef={discussion.ref}
          disabled={disabled}
        />
        <Slider
          label="Один ночной ход"
          unit="с"
          min={15}
          max={60}
          step={5}
          value={night.value}
          onValueChange={night.onChange}
          onBlur={night.onBlur}
          inputRef={night.ref}
          disabled={disabled}
        />
        <Text className="m-0 text-xs text-muted-foreground">
          Обсуждение можно продлить сразу. Ночное время изменится со следующего хода.
        </Text>
        <Button type="submit" variant="outline" disabled={disabled || !methods.formState.isDirty}>
          Сохранить время
        </Button>
      </Form>
    </section>
  );
};
