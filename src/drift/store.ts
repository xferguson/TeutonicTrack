import { createProgressStore } from './progressStore';

const store = createProgressStore('pairs', 'drift');

/** Seen and correct counts per pair id. Updated in memory first, then saved. */
export const { progress, loaded, loadError, saveError } = store;

/** Read the stored progress once per session; later calls return the same promise. */
export const loadDrift = store.load;

/**
 * Record one answer and save it. Call once per round.
 * Emits `gameRoundComplete`, not `roundComplete`: the journey and tapestry would take a pair id for a thread.
 */
export const answerPair = store.answer;

export const resetDriftForTests = store.resetForTests;
