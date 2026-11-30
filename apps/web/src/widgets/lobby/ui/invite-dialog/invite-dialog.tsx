import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldLabel,
  Form,
  Input,
  Text,
} from '@shared/ui';
import { useLobbyContext } from '../../model/context';

export const InviteDialog = ({ roomId }: { roomId: string }) => {
  const router = useRouter();
  const { join, busy, error, roomId: activeRoom } = useLobbyContext();
  const [dismissed, setDismissed] = useClientState(false);

  const handleOpenChange = (open: boolean) => {
    if (!open && !busy) {
      setDismissed(true);
      router.replace('/');
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    if (typeof password === 'string' && (await join(roomId, password))) setDismissed(true);
  };

  return (
    <Dialog open={!activeRoom && !dismissed} onOpenChange={handleOpenChange}>
      <DialogContent aria-busy={busy}>
        <DialogHeader>
          <DialogTitle>Войти в приватное лобби</DialogTitle>
          <DialogDescription>
            Введите пароль, который вам передал создатель лобби.
          </DialogDescription>
        </DialogHeader>
        <Form onSubmit={handleSubmit} className="grid gap-4">
          <Field>
            <FieldLabel htmlFor="invite-password">Пароль лобби</FieldLabel>
            <Input
              id="invite-password"
              name="password"
              type="password"
              autoComplete="off"
              minLength={8}
              maxLength={128}
              required
            />
          </Field>
          {error && (
            <Text role="alert" className="m-0 text-destructive">
              {error}
            </Text>
          )}
          <DialogFooter>
            <Button type="submit" variant="default" loading={busy}>
              Войти в лобби
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
