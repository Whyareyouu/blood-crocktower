export { default as Home } from './ui/home-page';

export const parseRoomInvite = (value: string | string[] | undefined) =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value) ? value : undefined;
