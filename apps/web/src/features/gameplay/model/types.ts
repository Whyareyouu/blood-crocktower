import type { GameCommand, GameView } from '@shared/api';

export type Change = <T>(path: string, method?: string, body?: object) => Promise<T>;
export type Perform = (task: () => Promise<void>) => Promise<void>;
export type Send = (command: GameCommand, onSuccess?: (view: GameView) => void) => void;
