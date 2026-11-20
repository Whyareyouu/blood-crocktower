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
  DialogDescription,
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
  const [withoutMotion, setWithoutMotion] = useClientState(false);

  const handleReveal = () => {
    setEntering(!withoutMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    setRevealed(true);
  };

  const handleRevealEnd = () => setEntering(false);

  const handleOpenChange = (value: boolean) => {
    setEntering(false);
    setOpen(value);
  };

  const handleMotion = () => {
    setEntering(false);
    setWithoutMotion((value) => !value);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        Роль и способность
      </DialogTrigger>
      <DialogContent className="@container max-w-(--role-dialog-width)">
        <DialogHeader>
          <DialogTitle>{revealed ? 'Ваша роль' : 'Ваша карта готова'}</DialogTitle>
          <DialogDescription>
            Эта информация видна только вам. Закройте окно, прежде чем показывать экран другим.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <>
            <Button
              type="button"
              variant="outline"
              className="justify-self-start"
              aria-pressed={withoutMotion}
              onClick={handleMotion}
            >
              Без движения
            </Button>
            {revealed ? (
              <>
                <RoleReveal
                  self={self}
                  entering={entering}
                  withoutMotion={withoutMotion}
                  onRevealEnd={handleRevealEnd}
                />
                <Text className="m-0 text-center text-sm text-muted-foreground">
                  Карточку можно открыть снова: «Роль и способность».
                </Text>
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
