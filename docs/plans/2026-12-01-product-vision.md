# Product vision

Status: accepted

TeutonicTrack is an offline PWA that teaches the Germanic languages together, using Frederick Bodmer's method from *The Loom of Language*.
It is for English speakers with about the linguistics background Bodmer expects.
We add nothing to the method; we make it playable.
The puzzles should depend on seeing several languages at once, not on flashcards or text-with-lookup.

## Scope

- Anchor: English.
- Learnable languages, each switched on or off: German (standard Hochdeutsch), Dutch (Netherlands), Afrikaans, Swedish, Norwegian Bokmål, Danish, Icelandic.
- Research ticket: Old English.
  It has no device text-to-speech, and its spelling and sound pairings and texts need different handling.
- Audio: the device's built-in text-to-speech (Web Speech API).
  When a device has no voice for a language (most likely Icelandic or Afrikaans), say so and fall back to silent play.
- Sources: free and openly licensed only.
  Candidates: Wiktionary translation tables via kaikki.org extracts, Swadesh lists, Tatoeba sentence groups, UDHR translations, public-domain texts.
  Data is credited (CC BY-SA or CC BY) in-app and in the repo.
- No native-speaker validation; proceed with sources as they are.
- All explanations are our own wording of Bodmer's ideas, never quoted from the book (copyright).

## Content breadth: complete catalogues, not samples

Every example in the Bodmer brief is a sample.
Content is built from the fullest free sources available, organised as catalogues (each its own research and data ticket):

- **Function words: the whole closed class**, systematically, in every language.
  This covers all personal, possessive, reflexive, demonstrative, relative, interrogative and indefinite pronouns.
  It also covers articles, prepositions, conjunctions, auxiliaries and modals, negation, quantifiers and numerals, and time, place and manner adverbs.
- **Cognate sets: as many shared-root words as can be extracted.**
  Source: Wiktionary etymology and translation data (kaikki.org), filtered to meanings where most languages share a root.
  Frequency lists set the order for introducing them.
  Non-cognate equivalents are kept as well, flagged as divergent (Swedish *och*); they are good teaching material.
- **Sound correspondences: the full set of regular rules.**
  - The High German consonant shift: all of it, including medial and final positions.
  - Shared West Germanic and North Germanic developments.
  - Shared vowel correspondences.
  - Scandinavian-specific changes: initial *j* loss (year/Jahr/år); *sk*; assimilations; loss of final *-n*.
  - Umlaut, Icelandic *þ/ð* retention, and English palatalisation (*ch*, *y*, *sh*).
  - Each cognate form is tagged with every rule it shows.
- **Affixes: all productive shared prefixes and suffixes.**
  For example be-, ge-, ver-/for-, er-, ent-/ont-, mis-, un-; -ness/-heit, -ship/-schaft, -dom/-tum, -hood, -less/-los, -ful/-voll, -ly/-lich/-lijk/-lig, -y/-ig, -ish/-isch/-isk, -ing/-ung, -er, -some/-sam/-som, -en.
- **Meaning drift: all cognate pairs whose meanings have separated**, not just the four in the brief.
- **Native compounds** where English borrowed a Latin word (Wasserstoff, Handschuh, Fernsehen, …).

The MVP Loom ships with whatever subset is curated first (function words plus the highest-frequency cognates).
The catalogues keep growing after that.

## Core content unit: the "thread"

One meaning, its form in every language, and annotations:

- tier: function word / core content word / meaning drift / compound / affix
- the sound correspondences each form shows (e.g. `t→z`, `th→d`)
- notes on meaning drift (deer ≠ Tier)
- the device voice reads each form aloud on demand

Bodmer's priority order sets the order threads are introduced: function words first, then core content words, then meaning drift.
Background spaced repetition records strength per thread × language, and that picks what each game serves.
The learner never sees a review queue.

## Game modes

### The Loom — polygon matching (user's idea, developed)

- Active languages sit at the corners of a polygon, with English as one corner.
- A jumble of forms of one or more threads gets dragged to the right corners; each is spoken as it lands.
- Difficulty grows by:
  - more languages;
  - several threads at once;
  - near-twins (Danish/Bokmål, Dutch/Afrikaans, Swedish/Danish), where the learner must use spelling cues (å/aa, ø/ö, ij/y, -et/-en).
- A completed set "weaves a thread" into the learner's tapestry, which is the visible record of progress.
- A short "why" note can appear afterwards, e.g. why German has z where English has t.

### Rosetta — parallel texts (user's idea, developed)

- The reader shows the same text in every active language side by side, one sentence per row.
  Tapping a sentence speaks it and highlights it in every language.
- The game is a chain:
  - Given a sentence in a random language, name the language.
  - Then pick its English meaning.
  - Then find its equivalent in each remaining language (or in a non-English pair).
- Grammar shows up only when a text needs it, as a pop-in note (Bodmer's "read early").

### Shift Lab — sound correspondences (new)

Exposure comes first: every game quietly counts how often the learner has met each rule.
Once a rule has enough examples, its lab unlocks:

- **Detective (discovery):** see 3–4 pairs (ten/zehn, two/zwei, tongue/Zunge), then predict German "tin" from a few choices.
  The learner works out the rule before it is named; then the explanation card unlocks and the rule joins the learner's Rulebook.
- **Transmuter (rules as operators):** turn the English word into the target form by applying rule tiles in order.
  For example, water → `t→ss` → `a→a` → Wasser; three → `th→d` → `ee→ei` → drei.
  Several languages can branch from one English word.
- **Forecast (prediction):** a never-seen English word must be matched to its form in 3 languages.
  Collected rules act as hints.
  This puts recognition before production, as Bodmer asks.

### Drift — meaning drift and false friends (new)

- A cognate pair is shown (deer/Tier, starve/sterben, town/Zaun, hound/Hund); choose the current meaning.
- The reveal gives the short history behind it.
- Variant, odd one out: four related forms where one has drifted or comes from another root (Swedish *och* vs and/und/en).

### Forge — word building (new)

- Affix families: build *-ness/-heit/-heid/-het/-hed* across languages.
- Compound riddles: Hand+Schuh → ? (glove); Wasser+Stoff → ? (hydrogen); Kühl+Schrank → ? (fridge).
  Guess the meaning from the parts.

### Pattern Lens — minimal grammar (new, later)

- Grammar compared side by side and recognition only: spot the verb in second position, spot the suffixed article (*huset*), spot the verb at the end of a German or Dutch subordinate clause.
- Ordered by distance from English: Scandinavian, then Dutch, then German.

## Product decisions

- MVP mode: **The Loom only.**
  Rosetta, Shift Lab, Drift, Forge and Pattern Lens come later.
- Progression: **a branching Journey with replay.**
  The learner chooses paths as they go; each finished node unlocks several neighbours, and nothing is a forced straight line.
- Production: **recognition first, then building.**
  Building means assembling forms from tiles; there is no free typing.
- Rosetta texts, later and to research: UDHR, *The North Wind and the Sun*, Andersen and Grimm, Tatoeba.

## MVP: The Loom in detail

### Setup

- Toggle any of the 7 languages on or off; English is always on.
  The number of active languages sets the shape: 2 = facing sides, 3 = triangle, 4 = square, … 8 = octagon.
- Sound setting: on or off.
  When on, the device voice reads each form as it lands.

### A round

- **One thread per round** (decided).
- The English corner shows the English form, pre-placed as the clue.
- The forms in the other languages are scattered in the centre as tiles (the "jumble").
- Drag each tile to its language's corner.
- Identical forms (e.g. *hus* in Swedish, Danish and Bokmål) appear once per language, so either copy fits either corner.

### Feedback

- **Correct:** the tile snaps in and is spoken, and the letters that show a sound rule glint (e.g. the *z* in *zehn*).
- **Wrong:** the tile bounces back; there are no lives and no timer.
  After two misses on a tile, a spelling-cue hint (e.g. "å appears in Swedish, Danish and Norwegian").
- **Thread complete:** it is woven into the tapestry.
  An optional "why" card tells the history in our own words.

### Difficulty ladder (chosen automatically by thread strength)

- More languages.
- Harder threads: less transparent cognates, divergent forms, function words with irregular spellings.
- Near-twins side by side: Danish/Bokmål, Dutch/Afrikaans, Swedish/Danish.
- **Fray (build tier):** a strong thread's tile comes partly unravelled (missing letters), and the learner rebuilds it from letter tiles.
- Later and optional: a speed-weave challenge.
  Calm is the default.

### Journey map (MVP)

- Nodes are themed sets of about 8–15 threads.
  Finishing a node unlocks 1–3 neighbours; the learner picks the route.
- Trunk, in Bodmer's order: little words (function words), then core words, then drifted words.
  - Little-words branches: pronouns, articles and demonstratives, conjunctions, prepositions, question words, modals and auxiliaries, time and place words.
  - Core-word branches: numbers, family, body, home, nature, animals, food, actions, qualities.
  - Sound-rule nodes (e.g. "th→d words", "t→z words") gather threads by the sound rule they share.
    This gives early exposure to the rules ahead of Shift Lab.
- Progress is shown as the tapestry: one woven row per mastered thread, coloured by language.

## Further Loom decisions

- English is the clue (always pre-placed).
- One meaning per round.
- Wrong drops: no penalty; hint after two misses; mistakes feed only the background review.
- Word lists: start now from free sources; the user's lists are merged in when supplied.
