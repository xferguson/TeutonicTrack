import type { PlacementEvent } from '../contracts/round';

/** A tiny typed event bus. Later features subscribe instead of editing the screens that emit. */
export interface EventBus<E extends Record<string, unknown>> {
  on<K extends keyof E>(name: K, listener: (payload: E[K]) => void): () => void;
  emit<K extends keyof E>(name: K, payload: E[K]): void;
}

export function createEventBus<E extends Record<string, unknown>>(): EventBus<E> {
  const listeners = new Map<keyof E, Set<(payload: never) => void>>();
  return {
    on(name, listener) {
      const set = listeners.get(name) ?? new Set();
      set.add(listener as (payload: never) => void);
      listeners.set(name, set);
      return () => void set.delete(listener as (payload: never) => void);
    },
    emit(name, payload) {
      // copy, so a listener that unsubscribes mid-emit doesn't skip its neighbours
      for (const fn of [...(listeners.get(name) ?? [])]) {
        try {
          (fn as (p: typeof payload) => void)(payload);
        } catch (err) {
          console.error(`Listener for "${String(name)}" failed`, err);
        }
      }
    },
  };
}

export interface RoundCompleteEvent {
  threadId: string;
  /** Wrong placements during the round. */
  misses: number;
}

export interface AppEvents extends Record<string, unknown> {
  placement: PlacementEvent;
  roundComplete: RoundCompleteEvent;
}

/** The app-wide bus. */
export const events = createEventBus<AppEvents>();
