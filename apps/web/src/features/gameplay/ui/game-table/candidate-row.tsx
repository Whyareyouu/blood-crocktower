import type { GamePublicPlayer } from '@shared/api';
import { Button, Popover, PopoverContent, PopoverTitle, PopoverTrigger, Text } from '@shared/ui';
import { seatColor } from './seat-color';

export const CandidateRow = ({
  player,
  nominator,
  status,
  active = false,
}: {
  player?: GamePublicPlayer;
  nominator?: GamePublicPlayer;
  status: string;
  active?: boolean;
}) => (
  <li
    aria-current={active ? 'step' : undefined}
    className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-transparent px-2 has-focus-visible:border-ring aria-[current=step]:border-link aria-[current=step]:bg-accent"
  >
    {player ? (
      <Popover>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 min-w-0 justify-start gap-2 px-0 text-start font-normal"
              aria-label={`Номинант №${player.seat + 1} · ${player.name}`}
            />
          }
        >
          <span
            className="grid size-6 shrink-0 place-items-center rounded-sm text-xs font-semibold tabular-nums text-(--seat-number-text)"
            style={{ backgroundColor: seatColor(player) }}
          >
            {player.seat + 1}
          </span>
          <span className="min-w-0 truncate">{player.name}</span>
        </PopoverTrigger>
        <PopoverContent>
          <PopoverTitle className="wrap-anywhere">
            №{player.seat + 1} · {player.name}
          </PopoverTitle>
          {nominator && (
            <Text className="m-0 wrap-anywhere">Номинировал игрок {nominator.name}.</Text>
          )}
          <Text className="m-0">{status}</Text>
        </PopoverContent>
      </Popover>
    ) : (
      <Text className="m-0 py-2 text-sm">Участник</Text>
    )}
    <span
      className={active ? 'shrink-0 text-xs text-link' : 'shrink-0 text-xs text-muted-foreground'}
    >
      {status}
    </span>
  </li>
);
