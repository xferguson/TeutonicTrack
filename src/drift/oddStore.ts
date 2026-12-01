import { createProgressStore } from './progressStore';

/** Odd-one-out progress, kept under its own key in the `drift` store so it never touches the pairs data. */
export const ODD_KEY = 'oddOneOut';
export const oddStore = createProgressStore(ODD_KEY, 'oddOneOut');
