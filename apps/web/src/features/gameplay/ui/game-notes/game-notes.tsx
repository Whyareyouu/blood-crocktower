import { useForm } from 'react-hook-form';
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
} from '@shared/ui';

export const GameNotes = () => {
  const methods = useForm({ defaultValues: { notes: '' } });

  return (
    <Dialog>
      <DialogTrigger render={<Button type="button" variant="outline" />}>Заметки</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Личные заметки</DialogTitle>
          <DialogDescription>
            Черновик остаётся на этом экране до выхода из комнаты или перезагрузки. Другие участники
            его не получают.
          </DialogDescription>
        </DialogHeader>
        <Form methods={methods}>
          <label className="grid gap-2">
            Заметки о партии
            <Textarea {...methods.register('notes')} rows={8} maxLength={10000} />
          </label>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
