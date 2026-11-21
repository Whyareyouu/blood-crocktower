import type { GamePublicPlayer } from '@shared/api';

export const seatColor = ({ seat, colorSeat }: GamePublicPlayer) =>
  `var(--seat-color-${colorSeat ?? seat + 1}, var(--parchment-100))`;
