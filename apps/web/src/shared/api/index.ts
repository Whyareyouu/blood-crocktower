export { api, APIError } from './client';
export { change } from './change';
export type * from './generated';

export const roomPlayerAvatarUrl = (roomId: string, playerId: string) =>
  `/api/v1/rooms/${encodeURIComponent(roomId)}/players/${encodeURIComponent(playerId)}/avatar`;
