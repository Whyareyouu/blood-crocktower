export { api, APIError } from './client';
export { change } from './change';
export type * from './generated';

export const roomPlayerAvatarUrl = (roomId: string, playerId: string, version?: string) =>
  version
    ? `/api/v1/rooms/${encodeURIComponent(roomId)}/players/${encodeURIComponent(playerId)}/avatar?v=${encodeURIComponent(version)}`
    : undefined;
