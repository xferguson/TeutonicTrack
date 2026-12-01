import { signal } from '@preact/signals';
import { getSetting, setSetting } from '../storage';

/** Sound is off until the learner turns it on (design direction). */
export const soundOn = signal(false);

/** Set once the user changes a setting, so a slow initial load can't overwrite their choice. */
let userChanged = false;

export async function loadSettings(): Promise<void> {
  const stored = await getSetting('soundOn', false);
  if (!userChanged) soundOn.value = stored;
}

/** Change and persist the sound setting. Returns false (and reverts) if saving failed. */
export async function setSoundOn(on: boolean): Promise<boolean> {
  userChanged = true;
  const previous = soundOn.value;
  soundOn.value = on;
  try {
    await setSetting('soundOn', on);
    return true;
  } catch (err) {
    console.error('Could not save sound setting', err);
    soundOn.value = previous;
    return false;
  }
}

export function resetSettingsForTests(): void {
  userChanged = false;
  soundOn.value = false;
}
