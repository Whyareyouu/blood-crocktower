import type { GameView } from '@shared/api';
import type { Change, Perform, Send } from './types';

export type GameCommandConnection = {
  disabled: boolean;
  action: Perform;
  change: Change;
  onView: (view: GameView | null) => void;
};

export const bindGameCommands = (
  roomId: string,
  view: GameView | null | undefined,
  { disabled, action, change, onView }: GameCommandConnection,
) => {
  const pendingCorrection = !!view?.arbitration?.proposals.some(
    (proposal) => proposal.id && proposal.status === 'pending',
  );
  const recoveryPaused = !!view?.recoveryPaused;
  const privateDisabled =
    disabled || recoveryPaused || pendingCorrection || !!view?.storytellerPaused;

  const send: Send = (command, onSuccess) =>
    void action(async () => {
      const updatedView = await change<GameView>(`/rooms/${roomId}/game/commands`, 'POST', command);
      onView(updatedView);
      onSuccess?.(updatedView);
    });

  return {
    send,
    privateDisabled,
    playDisabled: privateDisabled || !!view?.arbitration?.paused,
    programDisabled: disabled || recoveryPaused,
  };
};
