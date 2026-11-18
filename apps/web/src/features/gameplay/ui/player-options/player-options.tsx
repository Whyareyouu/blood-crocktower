import type { GameView } from '@shared/api';

export const PlayerOptions = ({
  view,
  optional = false,
}: {
  view: GameView;
  optional?: boolean;
}) => {
  return (
    <>
      {optional && <option value="">Не выбрано</option>}
      {view.players.map((p) => (
        <option key={p.id} value={p.id}>
          {p.seat + 1}. {p.name}
          {p.alive ? '' : ' (мёртв)'}
        </option>
      ))}
    </>
  );
};
