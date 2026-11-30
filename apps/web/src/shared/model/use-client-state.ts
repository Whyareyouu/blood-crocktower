'use client';
import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

export const useClientState = <T>(initial?: T | (() => T)): [T, Dispatch<SetStateAction<T>>] => {
  const [model] = useState(() => createClientStore(initial));

  return [useStore(model, (state) => state.value), model.getState().set];
};

export const createClientStore = <T>(initial?: T | (() => T)) =>
  createStore<{
    value: T;
    set: Dispatch<SetStateAction<T>>;
  }>((set) => ({
    value: (typeof initial === 'function' ? (initial as () => T)() : initial) as T,
    set: (update) =>
      set((state) => ({
        value: typeof update === 'function' ? (update as (value: T) => T)(state.value) : update,
      })),
  }));
