'use client';
import { createContext, useContext } from 'react';
import type { Session } from '@shared/api';
import type { useLobby } from './use-lobby';

export type LobbyModel = ReturnType<typeof useLobby> & {
  session: Session;
};
export const LobbyContext = createContext<LobbyModel | null>(null);

export const useLobbyContext = () => {
  const value = useContext(LobbyContext);

  if (!value) throw new Error('Нет контекста лобби.');
  return value;
};
