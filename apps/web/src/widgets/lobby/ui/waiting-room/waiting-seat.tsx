import type { CSSProperties } from 'react';
import type { Participant } from '@shared/api';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@shared/ui';
import { ParticipantRow } from '../participant-row';

export const WaitingSeat = ({
  participant,
  index,
  capacity,
}: {
  participant?: Participant;
  index: number;
  capacity: number;
}) => {
  const angle = (index / capacity) * 2 * Math.PI - Math.PI / 2;
  const position = {
    '--seat-x': `${50 + 43 * Math.cos(angle)}%`,
    '--seat-y': `${50 + 43 * Math.sin(angle)}%`,
  } as CSSProperties;

  return (
    <li
      style={position}
      className={`min-w-0 text-center ${capacity <= 12 ? '@min-[40rem]:absolute @min-[40rem]:left-(--seat-x) @min-[40rem]:top-(--seat-y) @min-[40rem]:w-20 @min-[40rem]:-translate-x-1/2 @min-[40rem]:-translate-y-1/2' : ''}`}
    >
      {participant ? (
        <Dialog>
          <DialogTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                className="grid w-full justify-items-center gap-2 px-1 py-2"
                aria-label={`Место ${index + 1}: ${participant.user.login}, ${participant.ready ? 'готов' : 'не готов'}. Открыть действия участника`}
              />
            }
          >
            <span
              className="relative grid size-12 place-items-center rounded-full border border-solid border-(--control-border) bg-secondary font-heading text-2xl"
              aria-hidden="true"
            >
              {participant.user.login.slice(0, 1).toLocaleUpperCase('ru')}
              <span className="absolute -start-2 -top-2 grid size-6 place-items-center rounded-full bg-background font-sans text-xs tabular-nums">
                {index + 1}
              </span>
              {participant.ready && (
                <span className="absolute -bottom-1 -end-1 grid size-6 place-items-center rounded-full bg-background font-sans text-base">
                  ✓
                </span>
              )}
            </span>
            <span className="block max-w-full truncate text-sm">{participant.user.login}</span>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{participant.user.login}</DialogTitle>
              <DialogDescription>
                Место {index + 1} · {participant.ready ? 'Готов' : 'Не готов'}
              </DialogDescription>
            </DialogHeader>
            <ul className="m-0 list-none p-0">
              <ParticipantRow p={participant} />
            </ul>
          </DialogContent>
        </Dialog>
      ) : (
        <div className="grid justify-items-center gap-2 p-2 text-muted-foreground">
          <span className="grid size-12 place-items-center rounded-full border border-dashed border-(--control-border) text-sm tabular-nums">
            {index + 1}
          </span>
          <span className="text-xs">Свободно</span>
        </div>
      )}
    </li>
  );
};
