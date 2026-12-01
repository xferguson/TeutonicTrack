import { createProgressStore } from './progressStore';

const store = createProgressStore('pairs');

/** Seen and correct counts per pair id. Updated in memory first, then saved. */
export const { progress, loaded, loadError, saveError } = store;

/** Read the stored progress once per session; later calls return the same promise. */
export const loadDrift = store.load;

/**
 * Record one answer and save it. Call once per round.
 * Deliberately emits no `roundComplete`: the journey and tapestry stores record whatever thread id they
 * receive, so a Drift pair id would add bogus rows. A typed Drift event or an id filter is a follow-up.
 */
export const answerPair = store.answer;

export const resetDriftForTests = store.resetForTests;
