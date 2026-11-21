import { BookOpen } from 'lucide-react';
import { useId } from 'react';
import type { GamePublicPlayer, GameSelf } from '@shared/api';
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
  const [informationPage, setInformationPage] = useClientState(0);
  const noticeId = useId();

  const information = self.information ?? [];
  const unread = information.length > seenCount;
  const page = Math.min(informationPage, Math.max(0, information.length - 1));
  const entry = information.at(-1 - page);

  const name = (id?: string) => players.find((player) => player.id === id)?.name ?? '—';

  const handleRevealEnd = () => setEntering(false);

  const showRole = () => {
    setEntering(!opened && !matchMedia('(prefers-reduced-motion: reduce)').matches);
    setOpened(true);
  };

  const handleOpenChange = (value: boolean) => {
    if (value && unread) {
      setInformationPage(0);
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
    if (value === 'information' && unread) setInformationPage(0);
    if (tab === 'information' || value === 'information') setSeenCount(information.length);
    if (value === 'role') showRole();
    else setEntering(false);
    setTab(String(value));
  };

  const showNewer = () => setInformationPage(Math.max(0, page - 1));

  const showOlder = () => setInformationPage(Math.min(page + 1, information.length - 1));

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
                  className="min-h-0 focus-visible:-outline-offset-2"
                >
                  <div className="flex h-full min-h-0 flex-col gap-4">
                    {entry && (
                      <div
                        key={page}
                        className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:[scrollbar-width:none]"
                      >
                        <InformationList information={[entry]} name={name} detailed />
                      </div>
                    )}
                    {information.length > 1 && (
                      <nav
                        aria-label="Личные сведения"
                        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-0 border-t border-solid border-(--border) pt-3"
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={page === 0}
                          onClick={showNewer}
                        >
                          Новее
                        </Button>
                        <Text role="status" className="m-0 text-sm tabular-nums">
                          {page + 1} из {information.length}
                        </Text>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={page === information.length - 1}
                          onClick={showOlder}
                        >
                          Старее
                        </Button>
                      </nav>
                    )}
                  </div>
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
