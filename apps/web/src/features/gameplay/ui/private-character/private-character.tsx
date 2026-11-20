import { useRoleCatalog } from '@entities/role';
import type { GameSelf } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Text,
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
  const { roleName } = useRoleCatalog();
  const [open, setOpen] = useClientState(false);
  const [revealed, setRevealed] = useClientState(false);
  const [entering, setEntering] = useClientState(false);

  const handleReveal = () => {
    setEntering(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    setRevealed(true);
  };

  const handleRevealEnd = () => setEntering(false);

  const handleOpenChange = (value: boolean) => {
    setEntering(false);
    setOpen(value);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        Роль и способность
      </DialogTrigger>
      <DialogContent className="@container max-w-(--role-dialog-width)">
        <DialogHeader>
          <DialogTitle>{revealed ? 'Ваша роль' : 'Ваша карта готова'}</DialogTitle>
        </DialogHeader>
        {open && (
          <>
            {revealed ? (
              <>
                <RoleReveal self={self} entering={entering} onRevealEnd={handleRevealEnd} />
                {self.choice && (
                  <Text>
                    Последний отправленный выбор: {roleName(self.choice.role)};{' '}
                    {self.choice.targets?.map(name).join(', ') || 'без целей'}.
                  </Text>
                )}
                <InformationList information={self.information ?? []} name={name} />
              </>
            ) : (
              <div className="grid min-w-0 grid-cols-1 justify-items-center gap-6 rounded-xl bg-background p-4 sm:p-6">
                <span
                  className="grid min-h-48 w-32 max-w-full place-items-center rounded-xl border border-solid border-(--control-border) bg-secondary font-heading text-2xl"
                  aria-hidden="true"
                >
                  Карта
                </span>
                <Text className="m-0 text-center">
                  Сервер уже назначил вам персонажа. Откройте свою карту, когда будете готовы.
                </Text>
                <Button type="button" variant="default" onClick={handleReveal}>
                  Открыть карту
                </Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
