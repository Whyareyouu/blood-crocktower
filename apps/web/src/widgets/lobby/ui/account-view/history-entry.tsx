import { alignmentName, useRoleCatalog } from '@entities/role';
import { ArrowRight, Check, X } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Text,
  Title,
} from '@shared/ui';
import type { AccountEntry } from '../../lib/account-statistics';
import { useLobbyContext } from '../../model/context';
import { scripts, modes } from '../../lib/constants';

const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Europe/Moscow',
});

export const HistoryEntry = ({ room, role, alignment, winner, finishedAt }: AccountEntry) => {
  const { selectRoom, blocked } = useLobbyContext();
  const { roleName } = useRoleCatalog();

  const date = dateFormat.format(new Date(finishedAt)).replace(/\sг\.$/, '');
  const script = scripts[room.script];
  const mode = modes[room.mode];
  const character = roleName(role);
  const side = alignmentName(alignment ?? '');
  const won = alignment === winner;
  const outcome = alignment ? (won ? 'Победа' : 'Поражение') : '—';
  const details = [
    ['Дата', date],
    ['Сценарий', script],
    ['Ведение', mode],
    ['Ваш персонаж', character],
    ['Итоговая сторона', side],
    ['Победившая сторона', alignmentName(winner)],
  ];

  const handleOpenRoom = () => selectRoom(room.id);

  return (
    <article
      id={`history-${room.id}`}
      tabIndex={-1}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-0 border-t border-solid border-(--border) py-5 text-sm min-[701px]:grid-cols-[5rem_minmax(0,1fr)_minmax(6.25rem,.7fr)_minmax(5.5rem,.56fr)_auto] min-[901px]:grid-cols-[5.625rem_minmax(0,1fr)_9.375rem_8.125rem_auto] min-[901px]:gap-x-4"
    >
      <time dateTime={finishedAt} className="max-[700px]:col-start-1">
        {date}
      </time>
      <div className="min-w-0 max-[700px]:col-start-1">
        {script}
        <small className="mt-1 block text-xs text-muted-foreground">{mode}</small>
      </div>
      <div className="min-w-0 max-[700px]:col-start-1">
        <strong className="font-medium">{character}</strong>
        <small className="mt-1 block text-xs text-muted-foreground">
          Итоговая сторона: {side.toLocaleLowerCase('ru-RU')}
        </small>
      </div>
      <span
        data-outcome={alignment ? (won ? 'win' : 'loss') : undefined}
        className="inline-flex items-center gap-2 text-muted-foreground data-[outcome=win]:text-(--result-victory) data-[outcome=loss]:text-(--evil) max-[700px]:col-start-1"
      >
        {alignment &&
          (won ? (
            <Check className="size-4 shrink-0" aria-hidden="true" />
          ) : (
            <X className="size-4 shrink-0" aria-hidden="true" />
          ))}
        {outcome}
      </span>
      <Dialog>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-11 text-muted-foreground hover:text-foreground max-[700px]:col-start-2 max-[700px]:row-[1/5]"
            />
          }
          aria-label={`Открыть итог партии «${room.name}» от ${date}`}
        >
          <ArrowRight aria-hidden="true" />
        </DialogTrigger>
        <DialogContent
          className="max-w-[35rem] border-input"
          overlayClassName="bg-(--account-dialog-overlay) backdrop-blur-sm"
        >
          <DialogHeader>
            <DialogTitle className="font-sans">Итог партии</DialogTitle>
          </DialogHeader>
          <div className="min-w-0">
            <Title as="h3" variant="subsection" className="m-0">
              {room.name}
            </Title>
            {alignment && (
              <Text
                data-won={won}
                className="m-0 mt-2 text-(--evil) data-[won=true]:text-(--result-victory)"
              >
                {outcome}
              </Text>
            )}
            <dl className="mb-0 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-5 gap-y-2 max-[370px]:grid-cols-1">
              {details.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="m-0 max-[370px]:mb-2">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={blocked}
            onClick={handleOpenRoom}
            className="justify-self-start"
          >
            Открыть полный итог партии
          </Button>
        </DialogContent>
      </Dialog>
    </article>
  );
};
