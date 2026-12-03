# Gender tint class present but not drawn on Drift word cards

Pattern: yes

## What happened

The new Drift word cards carried the `gendered` class and its colour variables, and the e2e test checking for the class passed.
On screen the cards had no tint: a screenshot showed plain cards.

## Root cause

`.drift .word-face` (two classes) set the card's border and background, and outranked `.gendered` (one class) from `gender.css`.
The test asserted the class, not what the browser drew.

## Fix

The card's base box is now `:where(.drift) .word-face`, one class's weight, and `gender.css` names `.word-face.gendered` alongside `.tile.gendered`.
The e2e test now checks the card's computed left border is the gender's colour, and was seen to fail without the fix.

## Pattern

A class is not a style.
When a test is about something being shown in a colour, assert the computed style (`toHaveCSS`), not the class name.
Feature styles that restyle a shared component should not outrank the shared modifier classes.
