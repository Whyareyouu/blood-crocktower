import { alignmentName, useRoleCatalog } from '@entities/role';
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

export const PrivateCharacter = ({
  self,
  name,
}: {
  self: GameSelf;
  name: (id?: string) => string;
}) => {
  const { roleDescription, roleName } = useRoleCatalog();
  const [open, setOpen] = useClientState(false);
  const [revealed, setRevealed] = useClientState(false);

  const handleReveal = () => setRevealed(true);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        Роль и способность
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{revealed ? 'Ваша роль' : 'Ваша карта готова'}</DialogTitle>
          <DialogDescription>
            Эта информация видна только вам. Закройте окно, прежде чем показывать экран другим.
          </DialogDescription>
        </DialogHeader>
        {open &&
          (revealed ? (
            <>
              <article className="rounded-xl border border-solid border-(--paper-border) bg-(--parchment) p-6 text-(--paper-ink) [&_p]:text-(--paper-ink)">
                <Text className="m-0 text-center text-sm">{alignmentName(self.alignment)}</Text>
                <Text className="my-3 text-center font-heading text-2xl font-semibold">
                  {roleName(self.role)}
                </Text>
                <Text className="m-0">{roleDescription(self.role)}</Text>
              </article>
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
          ))}
      </DialogContent>
    </Dialog>
  );
};
