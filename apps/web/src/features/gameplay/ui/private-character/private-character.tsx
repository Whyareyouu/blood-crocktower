import type { GameSelf } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@shared/ui';
import { InformationList } from '../information-list';
import { RoleReveal } from './role-reveal';

export const PrivateCharacter = ({
  self,
  name,
}: {
  self: GameSelf;
  name: (id?: string) => string;
}) => {
  const [open, setOpen] = useClientState(false);
  const [opened, setOpened] = useClientState(false);
  const [entering, setEntering] = useClientState(false);

  const handleRevealEnd = () => setEntering(false);

  const handleOpenChange = (value: boolean) => {
    setEntering(value && !opened && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (value) setOpened(true);
    setOpen(value);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        Показать роль и способность
      </DialogTrigger>
      <DialogContent className="@container max-w-(--role-dialog-width)">
        <DialogHeader>
          <DialogTitle>Ваша роль</DialogTitle>
        </DialogHeader>
        {open && (
          <>
            <RoleReveal self={self} entering={entering} onRevealEnd={handleRevealEnd} />
            <InformationList information={self.information ?? []} name={name} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
