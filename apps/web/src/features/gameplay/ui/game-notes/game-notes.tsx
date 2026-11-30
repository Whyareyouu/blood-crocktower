import { useForm } from 'react-hook-form';
import type { ChangeEvent } from 'react';
import { browserStorage, useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Form,
  Textarea,
  Text,
} from '@shared/ui';

const maxNotesLength = 10000;

export const GameNotes = ({ userId, roomId }: { userId: string; roomId: string }) => {
  const methods = useForm({ defaultValues: { notes: '' } });
  const [saveFailed, setSaveFailed] = useClientState(false);

  const key = `blood:notes:${userId}:${roomId}`;

  const handleOpenChange = (open: boolean) => {
    if (!open || saveFailed) return;
    methods.reset({ notes: (browserStorage.getItem(key) ?? '').slice(0, maxNotesLength) });
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setSaveFailed(!browserStorage.setItem(key, event.target.value));
  };

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>Заметки</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Личные заметки</DialogTitle>
          <DialogDescription>
            Черновик автоматически сохраняется в этом браузере для вашего аккаунта и партии.
          </DialogDescription>
        </DialogHeader>
        <Form methods={methods}>
          <label className="grid gap-2">
            Заметки о партии
            <Textarea
              {...methods.register('notes', { onChange: handleChange })}
              rows={8}
              maxLength={maxNotesLength}
            />
          </label>
          {saveFailed && (
            <Text role="status" className="text-destructive">
              Браузер не сохранил черновик. Скопируйте заметки перед выходом.
            </Text>
          )}
        </Form>
      </DialogContent>
    </Dialog>
  );
};
