import type { GamePublicEvent } from '@shared/api';

export const values = (data: FormData, keys: string[]) => {
  return keys.map((key) => String(data.get(key) ?? '')).filter(Boolean);
};

export const registration = (data: FormData): Record<string, string> => {
  return Object.fromEntries(
    Array.from(data.entries())
      .filter(([key, value]) => key.startsWith('registration:') && value)
      .map(([key, value]) => [key.slice('registration:'.length), String(value)]),
  );
};

export const eventText = (
  event: GamePublicEvent,
  name: (id?: string) => string,
  roleName: (id?: string) => string,
): string => {
  const actor = name(event.playerId),
    target = name(event.targetId);
  switch (event.kind) {
    case 'claim':
      return `${actor}: ${event.text}`;
    case 'nominate':
    case 'nomination':
      return `${actor} номинирует ${target}.`;
    case 'slayer':
      return `${actor} заявляет выстрел в ${target}.`;
    case 'traveler_join':
      return `${actor} вступает Странником: ${roleName(event.text)}.`;
    case 'exile':
      return `${target !== '—' ? target : actor} получает решение об изгнании.`;
    case 'resurrection':
      return `${actor} воскрешён.`;
    case 'death':
      return `${actor} погибает.`;
    case 'execution':
      return `${target !== '—' ? target : actor} казнён.`;
    case 'vote':
    case 'vote_counted':
      return `${actor}: ${event.yes ? 'за' : 'против'}.`;
    case 'ballot':
      return `За ${target} подано ${event.number} голосов.`;
    case 'slayer_result':
      return `Выстрел ${actor} в ${target} разрешён.`;
    case 'winner':
    case 'victory':
      return `Победило ${event.text === 'good' ? 'добро' : event.text === 'evil' ? 'зло' : event.text}.`;
    default:
      return (
        event.text ||
        `${actor}${event.targetId ? ` → ${target}` : ''}${event.number ? ` · ${event.number}` : ''}`
      );
  }
};
