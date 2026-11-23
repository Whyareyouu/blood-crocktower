import { useForm } from 'react-hook-form';
import { Button, Form, Text, Textarea } from '@shared/ui';
import type { Send } from '../../model/types';

export const ModeratorEndProposal = ({ send, disabled }: { send: Send; disabled: boolean }) => {
  const methods = useForm({ defaultValues: { reason: '' } });

  const handlePropose = () => {
    const reason = methods.getValues('reason').trim();
    if (!reason) {
      methods.setError('reason', { type: 'validate', message: 'Укажите причину завершения.' });
      return;
    }
    send({ kind: 'propose', ability: 'end_game', reason }, () => methods.reset());
  };

  return (
    <details className="border-t border-(--border) pt-2">
      <summary className="min-h-11 cursor-pointer py-3 text-sm text-link">
        Предложить завершить партию
      </summary>
      <Text className="m-0 text-sm">
        На решение даётся 60 секунд. Нужны голоса больше половины остальных подключённых игроков.
        Если они согласятся, партия прервётся без победителя.
      </Text>
      <Form methods={methods} onSubmit={handlePropose} className="mt-4 grid gap-3">
        <label className="grid gap-2 text-sm font-medium">
          Публичная причина
          <Textarea
            name="reason"
            required
            maxLength={2000}
            disabled={disabled}
            aria-invalid={!!methods.formState.errors.reason}
          />
        </label>
        {methods.formState.errors.reason?.type === 'validate' && (
          <Text role="alert" className="m-0 text-sm text-destructive">
            {methods.formState.errors.reason.message}
          </Text>
        )}
        <Button type="submit" variant="outline" disabled={disabled}>
          Вынести на голосование
        </Button>
      </Form>
    </details>
  );
};
