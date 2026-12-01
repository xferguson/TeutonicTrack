import { useEffect, useState } from 'preact/hooks';
import { offlineReady } from '../app/pwa';
import '../audio/audio.css';
import { useVoiceAvailability } from '../audio/useVoiceAvailability';
import { LANGUAGES } from '../lang/languages';
import type { LangCode } from '../contracts/content';
import { activeLangs, setLanguageActive, setSoundOn, soundOn } from '../settings/store';
import { isStoragePersisted } from '../storage';

export function SettingsScreen() {
  const [persistent, setPersistent] = useState(false);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => void isStoragePersisted().then(setPersistent, () => setPersistent(false)), []);

  async function onSound(on: boolean) {
    setSaveError(!(await setSoundOn(on)));
  }

  async function onLanguage(code: LangCode, on: boolean) {
    setSaveError(!(await setLanguageActive(code, on)));
  }

  const active = activeLangs.value;
  const voiceFor = useVoiceAvailability();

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
      <fieldset class="languages">
        <legend>Languages on the Loom</legend>
        <p class="muted">English is always shown. Keep at least one other language.</p>
        {LANGUAGES.filter((l) => l.code !== 'en').map((l) => {
          const on = active.includes(l.code);
          return (
            <div class="language-row" key={l.code}>
              <label class="toggle">
                <input
                  type="checkbox"
                  checked={on}
                  disabled={on && active.length === 1}
                  aria-describedby={`voice-${l.code}`}
                  onChange={(e) => void onLanguage(l.code, (e.target as HTMLInputElement).checked)}
                />
                <span class="code" aria-hidden="true">
                  {l.code.toUpperCase()}
                </span>
                {l.name}
              </label>
              {voiceFor(l.code) ? (
                <span id={`voice-${l.code}`} class="voice-status">
                  voice available
                </span>
              ) : (
                <span id={`voice-${l.code}`} class="voice-status missing">
                  no voice on this device
                </span>
              )}
            </div>
          );
        })}
      </fieldset>
      {saveError && <p role="alert">Couldn’t save that setting on this device.</p>}
      <p class="muted">
        Progress is stored on this device{persistent ? ' (persistent)' : ''}.{' '}
        {offlineReady.value ? 'Ready to work offline.' : 'Preparing offline use…'}
      </p>
    </section>
  );
}
