import { signal } from '@preact/signals';
import { getSetting, setSetting } from '../storage';

/** Sound is off until the learner turns it on (design direction). */
export const soundOn = signal(false);

export async function loadSettings(): Promise<void> {
  soundOn.value = await getSetting('soundOn', false);
}

export async function setSoundOn(on: boolean): Promise<void> {
  soundOn.value = on;
  await setSetting('soundOn', on);
}
