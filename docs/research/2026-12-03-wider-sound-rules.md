# Research: wider sound rules

Status: closed

Which regular differences between English and the other seven languages does the word sheet show that the rule catalogue did not yet explain?

## Method

- We listed the 1,636 of 2,276 sheet threads that had no Why chip.
- For each, we compared the English form with each cognate letter by letter and counted the recurring differences.
- Recurring differences that match known sound changes or regular word-building patterns became candidate rules.
- Each candidate was kept only if it tagged real cognates on the sheet and its look-alikes could be ruled out.

## What we added

- Consonants: c ↔ k, soft c ↔ s, w ↔ v, s ↔ German sch, st ↔ German "scht", gh ↔ ch, ght ↔ tt, aw/ow ↔ g/v, kn ↔ hn, wh ↔ w, Icelandic hl/hr/hn, lost n before s/th/d, mb ↔ m, x ↔ ks, st ↔ s.
- Vowels: Scandinavian breaking (heart ↔ hjärta), ee ↔ ju/y, ea ↔ ey, ee ↔ umlaut, ee ↔ æ, ee/ai ↔ aa/å, o ↔ a before ng, short i ↔ ü/u/y, u ↔ o, e ↔ ä.
- Endings: lost English endings (-en, -e, -a), Icelandic -ur, -y ↔ -ig, -ly ↔ -lich/-lig, -ness ↔ -heit/-het, -er ↔ -are/-ari, Latin verbs (-ieren, -era, -eer), -tion ↔ -sjon/-tie.

## Findings

- Threads with a Why chip rose from 640 to 1,126.
- 88 rules now tag threads; 70 of them tag at least eight, enough for Journey sound nodes.
- Letter patterns alone tag many unrelated pairs, so tagging now first checks that the two words look related (see the ADR on the cognate check).
- Some false positives remain; the hand check in `scripts/data/rules/hand-check.json` lists them, and `data/words/rule-coverage.md` reports them.
- Words built from a prefix the other language lacks (*beschreiben*, *buitenste*) are missed; they would need prefix stripping.
