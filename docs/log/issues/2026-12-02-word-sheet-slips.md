# Slips found in the word sheet

Pattern: no

## What happened

While drafting the missing languages we read every row of the sheet and noticed likely slips.
The source files are kept unchanged.
These are for the user to correct in the sheet, or for the manual overrides file.

## Likely slips

- German *die Erda* for *earth* (should be *die Erde*); *die Krebs* for *crayfish* (*der Krebs*); *dis Ritze* (*die*); *die Schaf* (*das*); *die Schnecke* is given for *snake* (the German for *snake* is *die Schlange*); *die Johannisbeere* and *Die Schlafwagen* are capitalised wrongly.
- German *løben* in the cell for *to praise* (a Danish word), *verlagen* (*verlangen*), *weifel* (*Zweifel*), *es ies fünf Uhr* (*ist*), *aif* (*auf*) in a clock phrase, *der Hals die Kehle* in one cell.
- Dutch *schium* (*schuim*), *numberbord* (*nummerbord*), *minder em minder*, *kussem* (*kussen*), *teleustellen*, *liet* for *dear* (*lief*), *wekelijk* (*werkelijk*).
- Danish *Strøn* for *current* (*Strøm*), *Sverrig* and *Svejts* for *Sweden* and *Switzerland*, *Tiltagen*, *Tankte*.
- Swedish *sjuta ihjäl* (*skjuta*), *förlågga* (*förlägga*), *kvåll* (*kväll*), *smålöje*.
- English *to prnounce* (*pronounce*).
- The verb *to deceive (intrans.)* has the translations for *to decide* in all five languages.
- The Dutch column uses pre-1947 spellings (*vleesch*, *bosch*, *oostersch*), which are rare in modern text.

## Root cause

The sheet was typed by hand from a printed word list.

## Fix

Partly fixed in W7.
The obvious slips are corrected in `data/source/corrections.csv`, which is applied when the words load; the exported sheets stay unchanged.
Each correction row carries a note naming the slip.
Correct the rest in the same file.

Not fixed, because the right answer is unclear:

- Danish *Tiltagen* for *increase*: the intended word is uncertain.
- Swedish *smålöje* for *smile*: it is a real, poetic Swedish word, so it may not be a slip; *småleende* is the common one.
- Swedish *tänkte* for *thought* (noun): probably *tanke*, but the Danish *Tankte* was the only one fixed.
- The verb *to deceive (intrans.)* carries the translations for *to decide*; the row should probably be removed or retranslated, which is a decision for the sheet owner.
- Dutch pre-1947 spellings (*vleesch*, *bosch*, *oostersch*): a modernisation pass, not a slip.
- *Svejtser* (Danish, *a Swiss*) is an older spelling and was left.
