import { useEffect, useState } from 'preact/hooks';
import { offlineReady } from '../app/pwa';
import '../audio/audio.css';
import { useVoiceStatus, type VoiceStatus } from '../audio/useVoiceAvailability';
import '../content/unreviewed.css';
import { isUnreviewed, UNREVIEWED_LABEL } from '../content/provenance';
import { GENDER_INFO, GENDER_LANGS, genderInks } from '../lang/genderColours';
import { genderTint, loadGenderTint, setGenderTint } from '../lang/genderTint';
import { genderStyle } from '../lang/genderView';
import { LANGUAGES, language } from '../lang/languages';
import type { Gender, LangCode } from '../contracts/content';
import {
  activeLangs,
  genderColours,
  resetGenderColours,
  setGenderColour,
  setLanguageActive,
  setSoundOn,
  soundOn,
} from '../settings/store';
import { isStoragePersisted } from '../storage';

const VOICE_TEXT: Record<VoiceStatus, string> = {
  checking: 'checking voices…',
  available: 'voice available',
  missing: 'no voice on this device',
};

/** The languages whose nouns can have gender `g`, for the colour key. */
function gendersLangs(g: Gender): string {
  return LANGUAGES.filter((l) => GENDER_LANGS[l.code]?.includes(g)).map((l) => language(l.code).name).join(', ');
}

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

  async function onGenderColour(gender: Gender, colour: string) {
    setSaveError(!(await setGenderColour(gender, colour)));
  }

  async function onResetColours() {
    setSaveError(!(await resetGenderColours()));
  }

  async function onLanguage(code: LangCode, on: boolean) {
    setSaveError(!(await setLanguageActive(code, on)));
  }

  const active = activeLangs.value;
  // the picker shows the colour the tint is drawn in on this screen: candle-lit vellum has its own inks
  const theme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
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
      <fieldset class="gender-colours">
        <legend>Gender colours</legend>
        <p class="muted">
          Nouns are tinted by their grammatical gender on the Loom and in Drift, and carry a small letter. Tap a colour to
          change it.
        </p>
        <label class="toggle">
          <input
            type="checkbox"
            checked={genderTint.value}
            onChange={(e) => void onGenderTint((e.target as HTMLInputElement).checked)}
          />
          Tint nouns by gender
        </label>
        <p class="muted">The letters stay either way.</p>
        {(Object.keys(GENDER_INFO) as Gender[]).map((g) => {
          const info = GENDER_INFO[g];
          return (
            <div class="gender-row" key={g}>
              <input
                type="color"
                id={`gender-colour-${g}`}
                aria-label={`Colour for ${info.name}`}
                value={genderInks(g, genderColours.value)[theme]}
                onChange={(e) => void onGenderColour(g, (e.target as HTMLInputElement).value)}
              />
              <span class="gender-about">
                <span class="gender-key gendered" data-gender={g} style={genderStyle(g)}>
                  <b aria-hidden="true">{info.mark}</b> {info.name}
                </span>
                <span class="muted gender-langs">{gendersLangs(g)}</span>
              </span>
            </div>
          );
        })}
        {Object.keys(genderColours.value).length > 0 && (
          <button type="button" class="btn" onClick={() => void onResetColours()}>
            Reset to the default colours
          </button>
        )}
      </fieldset>
      <fieldset class="languages">
        <legend>Languages on the Loom</legend>
        <p class="muted">English is always shown. Keep at least one other language. Each is written in its own ink.</p>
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
                <span class="code" data-lang={l.code} aria-hidden="true">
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
