'use client';

import { useState } from 'react';
import { useStore } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { createStore } from 'zustand/vanilla';

type ReadMarkers = {
  seen: Record<string, string>;
  markRead: (key: string, value: string) => void;
};

const storage = createJSONStorage<Pick<ReadMarkers, 'seen'>>(() => ({
  getItem: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Отметка остаётся доступной до закрытия комнаты.
    }
  },
  removeItem: (key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // Браузер может запретить доступ к хранилищу.
    }
  },
}));

export const useReadMarkers = (userId: string, roomId: string, kind: 'information' | 'chat') => {
  const [model] = useState(() =>
    createStore<ReadMarkers>()(
      persist(
        (set, get) => ({
          seen: {},
          markRead: (key, value) => {
            if (get().seen[key] !== value) {
              set((state) => ({ seen: { ...state.seen, [key]: value } }));
            }
          },
        }),
        {
          name: `blood:read:${userId}:${roomId}:${kind}`,
          storage,
          partialize: ({ seen }) => ({ seen }),
        },
      ),
    ),
  );

  return useStore(model);
};
