import { signal } from '@preact/signals';
import { getSetting, setSetting } from '../storage';

const KEY = 'genderTint';

/** Whether noun tiles are tinted by gender. On until the learner turns it off; the marks stay either way. */
export const genderTint = signal(true);

let loading: Promise<void> | null = null;
/** True once the learner has chosen, so a slow load cannot overwrite the choice. */
let chosen = false;
let queue: Promise<unknown> = Promise.resolve();

/** Read the stored choice once; later calls share the first. A storage failure leaves the tint on and is logged. */
export function loadGenderTint(): Promise<void> {
  loading ??= getSetting<unknown>(KEY, null).then(
    (raw) => {
      if (!chosen && typeof raw === 'boolean') genderTint.value = raw;
    },
    (err) => console.error('Could not read the gender tint setting', err),
  );
  return loading;
}

/** Change and persist the setting. Returns false (and reverts) if saving failed. */
export function setGenderTint(on: boolean): Promise<boolean> {
  const before = genderTint.value;
  genderTint.value = on;
  chosen = true;
  const result = queue.then(async () => {
    try {
      await setSetting(KEY, on);
      return true;
    } catch (err) {
      console.error('Could not save the gender tint setting', err);
      if (genderTint.value === on) genderTint.value = before;
      return false;
    }
  });
  queue = result;
  return result;
}

export function resetGenderTintForTests(): void {
  genderTint.value = true;
  loading = null;
  chosen = false;
  queue = Promise.resolve();
}
