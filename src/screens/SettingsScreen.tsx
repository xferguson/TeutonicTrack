import { useEffect, useState } from 'preact/hooks';
import { requestPersistentStorage } from '../storage';
import { setSoundOn, soundOn } from '../settings/store';

export function SettingsScreen() {
  const [persistent, setPersistent] = useState<boolean | null>(null);
  useEffect(() => void requestPersistentStorage().then(setPersistent, () => setPersistent(false)), []);

  return (
    <section class="settings" aria-label="Settings">
      <h2>Settings</h2>
      <label class="toggle">
        <input
          type="checkbox"
          checked={soundOn.value}
          onChange={(e) => void setSoundOn((e.target as HTMLInputElement).checked)}
        />
        Speak words as they are placed
      </label>
      <p class="muted">
        Progress is stored on this device{persistent ? ' (persistent)' : ''}. Works offline.
      </p>
    </section>
  );
}
