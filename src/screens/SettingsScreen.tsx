import { useEffect, useState } from 'preact/hooks';
import { offlineReady } from '../app/pwa';
import '../audio/audio.css';
import { useVoiceStatus, type VoiceStatus } from '../audio/useVoiceAvailability';
import '../content/unreviewed.css';
import { isUnreviewed, UNREVIEWED_LABEL } from '../content/provenance';
import { genderTint, loadGenderTint, setGenderTint } from '../lang/genderTint';
import { LANGUAGES } from '../lang/languages';
import type { LangCode } from '../contracts/content';
import { activeLangs, setLanguageActive, setSoundOn, soundOn } from '../settings/store';
import { isStoragePersisted } from '../storage';

const VOICE_TEXT: Record<VoiceStatus, string> = {
  checking: 'checking voices…',
  available: 'voice available',
  missing: 'no voice on this device',
};

export function SettingsScreen() {
  const [persistent, setPersistent] = useState(false);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => void loadGenderTint(), []);
  useEffect(() => void isStoragePersisted().then(setPersistent, () => setPersistent(false)), []);

  async function onSound(on: boolean) {
    setSaveError(!(await setSoundOn(on)));
  }

  async function onGenderTint(on: boolean) {
    setSaveError(!(await setGenderTint(on)));
  }

  async function onLanguage(code: LangCode, on: boolean) {
    setSaveError(!(await setLanguageActive(code, on)));
  }

  const active = activeLangs.value;
  const voiceFor = useVoiceStatus();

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
      <label class="toggle">
        <input
          type="checkbox"
          checked={genderTint.value}
          onChange={(e) => void onGenderTint((e.target as HTMLInputElement).checked)}
        />
        Tint nouns by gender
      </label>
      <p class="muted">The small gender marks (m, f, n, c, pl) stay either way.</p>
      <fieldset class="languages">
        <legend>Languages on the Loom</legend>
        <p class="muted">English is always shown. Keep at least one other language.</p>
        {LANGUAGES.filter((l) => l.code !== 'en').map((l) => {
          const on = active.includes(l.code);
          const unreviewed = isUnreviewed(l.code);
          return (
            <div class="language-row" key={l.code}>
              <label class="toggle">
                <input
                  type="checkbox"
                  checked={on}
                  disabled={on && active.length === 1}
                  aria-describedby={
                    unreviewed ? `voice-${l.code} unreviewed-${l.code}` : `voice-${l.code}`
                  }
                  onChange={(e) => void onLanguage(l.code, (e.target as HTMLInputElement).checked)}
                />
                <span class="code" aria-hidden="true">
                  {l.code.toUpperCase()}
                </span>
                {l.name}
              </label>
              <span id={`voice-${l.code}`} class={`voice-status ${voiceFor(l.code)}`}>
                {VOICE_TEXT[voiceFor(l.code)]}
              </span>
              {unreviewed && (
                <span id={`unreviewed-${l.code}`} class="unreviewed-note">
                  {UNREVIEWED_LABEL}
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
