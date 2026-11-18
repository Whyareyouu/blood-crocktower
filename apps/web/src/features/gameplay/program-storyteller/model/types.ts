import type { GameCommand, GameView, RoomView } from '@shared/api';

export type Send = (command: GameCommand) => void;
export type Props = {
  userId: string;
  view: GameView;
  disabled: boolean;
  send: Send;
  room: RoomView;
};
