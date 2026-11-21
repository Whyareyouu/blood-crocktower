import { BookOpen } from 'lucide-react';
import type { GameView, Script } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@shared/ui';
import type { Send } from '../../model/types';
import { InformationList } from '../information-list';
import { PlayerActions } from '../player-actions';
import { RoleReveal } from './role-reveal';

export const PrivateCharacter = ({
  view,
  userId,
  script,
  disabled,
  error,
  send,
}: {
  view: GameView;
  userId: string;
  script: Script;
  disabled: boolean;
  error?: string;
  send: Send;
}) => {
  const [open, setOpen] = useClientState(false);
  const [opened, setOpened] = useClientState(false);
  const [entering, setEntering] = useClientState(false);

  const self = view.self;
  if (!self) return null;

  const canAct =
    !view.winner && view.players.some((player) => player.id === userId && !player.exiled);

  const name = (id?: string) => view.players.find((player) => player.id === id)?.name ?? '—';

  const handleRevealEnd = () => setEntering(false);

  const handleOpenChange = (value: boolean) => {
    setEntering(value && !opened && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (value) setOpened(true);
    setOpen(value);
  };

  const sendAbility: Send = (command, onSuccess) => {
    send(command, () => {
      onSuccess?.();
      handleOpenChange(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        <BookOpen aria-hidden="true" />
        Роль и способность
      </DialogTrigger>
      <DialogContent className="@container max-w-(--role-dialog-width)">
        <DialogHeader>
          <DialogTitle>Ваша роль</DialogTitle>
        </DialogHeader>
        {open && (
          <>
            <RoleReveal self={self} entering={entering} onRevealEnd={handleRevealEnd} />
            {canAct && (
              <PlayerActions
                key={self.nightAction?.ability ?? self.dayAbility}
                view={view}
                userId={userId}
                script={script}
                disabled={disabled}
                error={error}
                send={sendAbility}
              />
            )}
            <InformationList information={self.information ?? []} name={name} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
