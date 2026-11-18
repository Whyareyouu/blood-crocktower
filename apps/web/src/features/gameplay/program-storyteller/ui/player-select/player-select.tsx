import type { GameView } from '@shared/api';
import { Select } from '@shared/ui';

export const PlayerSelect = ({
  view,
  name,
  disabled,
  optional = false,
}: {
  view: GameView;
  name: string;
  disabled: boolean;
  optional?: boolean;
}) => {
  return (
    <Select name={name} disabled={disabled}>
      {optional && <option value="">Не выбрано</option>}
      {view.players.map((p) => (
        <option key={p.id} value={p.id}>
          {p.seat + 1}. {p.name}
        </option>
      ))}
    </Select>
  );
};
