import { BookOpen } from 'lucide-react';
import { useId } from 'react';
import type { GameInformation, GamePublicPlayer, GameSelf } from '@shared/api';
import { cn } from '@shared/lib/utils';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Text,
} from '@shared/ui';
import { InformationList } from '../information-list';
import { RoleReveal } from './role-reveal';

const displayInformation = (information: GameInformation[]) => {
  let nextAssignment: GameInformation | undefined;

  return information.toReversed().filter((entry) => {
    if (entry.role !== 'cerenovus' || !entry.learnedRole) return true;
    const newer = nextAssignment;
    nextAssignment = entry;
    return !(
      newer?.learnedRole === entry.learnedRole &&
      newer.text === entry.text &&
      newer.day - entry.day <= 1
    );
  });
};

export const PrivateCharacter = ({
  self,
  players,
}: {
  self: GameSelf;
  players: GamePublicPlayer[];
}) => {
  const [open, setOpen] = useClientState(false);
  const [opened, setOpened] = useClientState(false);
  const [entering, setEntering] = useClientState(false);
  const [tab, setTab] = useClientState('role');
  const [seenCount, setSeenCount] = useClientState(0);
  const noticeId = useId();

  const information = self.information ?? [];
  const unread = information.length > seenCount;

  const name = (id?: string) => players.find((player) => player.id === id)?.name ?? '—';

  const handleRevealEnd = () => setEntering(false);

  const showRole = () => {
    setEntering(!opened && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    setOpened(true);
  };

  const handleOpenChange = (value: boolean) => {
    if (value && unread) {
      setTab('information');
      setSeenCount(information.length);
    } else if (value) {
      setTab('role');
      showRole();
    } else {
      if (tab === 'information') setSeenCount(information.length);
      setEntering(false);
    }
    setOpen(value);
  };

  const handleTab = (value: unknown) => {
    if (tab === 'information' || value === 'information') setSeenCount(information.length);
    if (value === 'role') showRole();
    else setEntering(false);
    setTab(String(value));
  };

  const role = (
    <RoleReveal
      self={self}
      entering={entering}
      focusOnMount={!information.length}
      compact={information.length > 0}
      onRevealEnd={handleRevealEnd}
    />
  );

  return (
    <div className="grid min-w-0 justify-items-start gap-1">
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="outline"
              aria-describedby={unread ? noticeId : undefined}
            />
          }
        >
          <BookOpen aria-hidden="true" />
          Роль и способность
        </DialogTrigger>
        <DialogContent
          className={cn(
            '@container max-w-(--role-dialog-width)',
            information.length > 0 && 'h-(--role-dialog-height) grid-rows-[auto_minmax(0,1fr)]',
          )}
        >
          <DialogHeader>
            <DialogTitle>Ваша роль</DialogTitle>
          </DialogHeader>
          {open &&
            (information.length ? (
              <Tabs value={tab} onValueChange={handleTab} className="min-h-0">
                <TabsList variant="line" aria-label="Роль и сведения" className="shrink-0">
                  <TabsTrigger value="role">Роль</TabsTrigger>
                  <TabsTrigger value="information">
                    {unread && tab !== 'information' ? 'Новые личные сведения' : 'Личные сведения'}
                  </TabsTrigger>
                </TabsList>
                <TabsContent
                  value="role"
                  className="min-h-0 overflow-y-auto overscroll-contain focus-visible:-outline-offset-2 lg:[scrollbar-width:none]"
                >
                  {role}
                </TabsContent>
                <TabsContent
                  value="information"
                  className="min-h-0 overflow-y-auto overscroll-contain focus-visible:-outline-offset-2 lg:[scrollbar-width:none]"
                >
                  <InformationList
                    information={displayInformation(information)}
                    name={name}
                    detailed
                  />
                </TabsContent>
              </Tabs>
            ) : (
              role
            ))}
        </DialogContent>
      </Dialog>
      <Text id={noticeId} role="status" className={unread ? 'm-0 text-xs text-link' : 'sr-only'}>
        {unread ? 'Новые личные сведения' : ''}
      </Text>
    </div>
  );
};
