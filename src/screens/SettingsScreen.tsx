import { useEffect, useState } from 'preact/hooks';
import { offlineReady } from '../app/pwa';
import { setSoundOn, soundOn } from '../settings/store';
import { isStoragePersisted } from '../storage';

export function SettingsScreen() {
  const [persistent, setPersistent] = useState(false);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => void isStoragePersisted().then(setPersistent, () => setPersistent(false)), []);

  async function onSound(on: boolean) {
    setSaveError(!(await setSoundOn(on)));
  }

  return (
    <section class="settings" aria-label="Settings">
      <h2>Settings</h2>
      <label class="toggle">
        <input
          type="checkbox"
          checked={soundOn.value}
          onChange={(e) => void onSound((e.target as HTMLInputElement).checked)}
        />
        Speak words as they are placed
      </label>
      {saveError && <p role="alert">Couldn’t save that setting on this device.</p>}
      <p class="muted">
        Progress is stored on this device{persistent ? ' (persistent)' : ''}.{' '}
        {offlineReady.value ? 'Ready to work offline.' : 'Preparing offline use…'}
      </p>
    </section>
  );
}
