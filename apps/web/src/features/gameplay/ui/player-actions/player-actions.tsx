import { CircleHelp } from 'lucide-react';
import { useRoleCatalog } from '@entities/role';
import type { GameView, Script } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  Text,
  Title,
} from '@shared/ui';
import { useEffect, useRef } from 'react';
import type { Send } from '../../model/types';
import {
  NightAbility,
  PublicReactions,
  StatementForm,
  useDeadlineClock,
} from '../../program-storyteller';
import { ArtistQuestionForm } from '../artist-question-form/artist-question-form';
import {
  ExpansionDayAction,
  isExpansionDayAbility,
} from '../expansion-day-action/expansion-day-action';
import { PublicAbilities } from '../public-abilities';
import { InformationList } from '../information-list';

const abilityTiming: Record<string, string> = {
  slayer: 'Можно применить днём один раз за партию.',
  artist: 'Можно применить днём один раз за партию.',
  savant: 'Можно применить днём.',
  gossip: 'Можно применить днём.',
  juggler: 'Можно применить в первый день.',
  moonchild: 'Можно применить днём, когда объявят о вашей смерти.',
  klutz: 'Можно применить днём, когда объявят о вашей смерти.',
  ravenkeeper: 'Можно применить в ночь вашей смерти.',
  matron: 'Можно применить днём до трёх раз.',
  gunslinger: 'Можно применить после первого голосования за день.',
  judge: 'Можно применить во время чужой номинации один раз за партию.',
  butcher: 'Можно применить после первой казни за день.',
  deviant: 'Можно применить днём.',
};

export const PlayerActions = ({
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
  const { allRoles, roleName } = useRoleCatalog();
  const [open, setOpen] = useClientState(false);
  const [resultStart, setResultStart] = useClientState<number | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  const night = view.phase === 'night' || view.phase === 'first_night';
  const action = view.self?.nightAction;
  const ability = night ? action?.ability : view.self?.dayAbility;
  const timer = view.arbitration?.timer;
  const expiresAt = timer?.expiresAt;
  const remaining = useDeadlineClock(expiresAt, view.arbitration?.serverTime, !!expiresAt);

  const player = view.players.find((item) => item.id === userId);
  const role = allRoles.find((item) => item.id === view.self?.role);
  const timing = role?.night;
  const when =
    role &&
    (abilityTiming[role.id] ||
      (timing?.firstNight && !timing.otherNight
        ? 'Способность срабатывает в первую ночь.'
        : timing?.otherNight && !timing.firstNight
          ? 'Ночное действие становится доступно после первой ночи, если выполнены условия способности.'
          : timing?.otherNight
            ? 'Если способность требует выбора, он доступен в ваш ночной ход.'
            : role.abilityRu));
  const information = view.self?.information ?? [];
  const results = resultStart === null ? [] : information.slice(resultStart);

  useEffect(() => {
    if (open && resultStart !== null) resultHeading.current?.focus();
  }, [open, resultStart]);

  if (role?.abilityType === 'passive') return null;

  const allowClarification = !night && (ability === 'artist' || ability === 'gossip');
  const reason = view.winner
    ? 'Партия завершена.'
    : player?.exiled
      ? 'Действие недоступно после изгнания.'
      : view.phase === 'role_deal' || !view.self
        ? 'Дождитесь раздачи ролей.'
        : !ability
          ? player?.alive === false
            ? 'Способность недоступна после смерти.'
            : when || 'Действие появится, когда наступит ваш ход.'
          : disabled || (view.arbitration?.paused && !action && !allowClarification)
            ? 'Дождитесь возобновления партии или завершения текущего действия.'
            : ability === 'slayer' && view.pending
              ? 'Дождитесь завершения публичного действия.'
              : expiresAt && remaining === 0
                ? 'Время на действие истекло.'
                : '';
  const structured = ability === 'savant' || ability === 'gossip';
  const ordinary =
    ability === 'slayer' ||
    ability === 'juggler' ||
    ability === 'moonchild' ||
    ability === 'artist';

  const handleOpen = (value: boolean) => {
    if (value) setResultStart(null);
    setOpen(value);
  };

  const sendAbility: Send = (command) => {
    if (reason) return;
    const before = information.length;
    send(command, (updated) => {
      if (command.kind === 'night_choice' || (updated.self?.information.length ?? 0) > before) {
        setResultStart(before);
      } else {
        setOpen(false);
      }
    });
  };

  const name = (id?: string) => view.players.find((item) => item.id === id)?.name ?? '—';

  return (
    <div className="grid min-w-0 justify-items-start gap-1">
      {reason && !open ? (
        <Popover>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="outline"
                aria-label="Применить способность. Когда доступна способность"
                className="text-muted-foreground"
              />
            }
          >
            Применить способность
            <CircleHelp aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent side="top">
            <PopoverTitle className="font-medium">Когда доступна способность</PopoverTitle>
            <Text className="m-0 text-sm">{reason}</Text>
          </PopoverContent>
        </Popover>
      ) : (
        <Dialog open={open} onOpenChange={handleOpen}>
          <DialogTrigger render={<Button type="button" variant="outline" disabled={!!reason} />}>
            Применить способность
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Применить способность</DialogTitle>
              {ability && resultStart === null && (
                <DialogDescription>{roleName(ability)}</DialogDescription>
              )}
            </DialogHeader>
            {error && (
              <Text role="alert" className="m-0 text-destructive">
                {error}
              </Text>
            )}
            {resultStart !== null ? (
              <div className="grid gap-3">
                <Title as="h3" variant="subtitle" className="m-0" tabIndex={-1} ref={resultHeading}>
                  {results.length ? 'Личные сведения' : 'Ход принят'}
                </Title>
                {results.length ? (
                  <InformationList information={results} name={name} />
                ) : (
                  <Text className="m-0 text-sm text-muted-foreground">
                    Итоги ночи объявляются на рассвете.
                  </Text>
                )}
              </div>
            ) : ability ? (
              <section className="grid min-w-0 gap-4" aria-label="Действие способности">
                {reason && <Text className="m-0 text-sm text-muted-foreground">{reason}</Text>}
                {night && action ? (
                  <NightAbility
                    action={action}
                    view={view}
                    userId={userId}
                    script={script}
                    disabled={!!reason}
                    send={sendAbility}
                  />
                ) : view.arbitration && ability === 'artist' ? (
                  <ArtistQuestionForm
                    view={view}
                    script={script}
                    disabled={!!reason}
                    send={sendAbility}
                  />
                ) : view.arbitration && structured ? (
                  <StatementForm
                    view={view}
                    ability={ability}
                    disabled={!!reason}
                    send={sendAbility}
                  />
                ) : isExpansionDayAbility(ability) ? (
                  <ExpansionDayAction
                    view={view}
                    script={script}
                    ability={ability}
                    disabled={!!reason}
                    send={sendAbility}
                  />
                ) : ordinary || structured ? (
                  <PublicAbilities
                    view={view}
                    ability={ability}
                    disabled={!!reason}
                    send={sendAbility}
                  />
                ) : (
                  <PublicReactions
                    view={view}
                    ability={ability}
                    disabled={!!reason}
                    send={sendAbility}
                  />
                )}
              </section>
            ) : (
              <Text className="m-0 text-sm text-muted-foreground">{reason}</Text>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
