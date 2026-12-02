/** What the Shift Lab screens read from the learner's rule progress. Implemented by `src/shiftlab/store.ts`. */
export interface RuleProgress {
  /** How many times the learner has met this rule in a game (0 if never). */
  exposure(ruleId: string): number;
  /** True once the rule has had enough exposures for its lab to open. */
  isUnlocked(ruleId: string): boolean;
  /** True once the learner has finished the rule's Detective puzzle. */
  isLearned(ruleId: string): boolean;
  /** Record that the learner finished the rule's Detective puzzle. Unknown rule ids are ignored. */
  markLearned(ruleId: string): void;
  /** The ids of every unlocked rule; changes as exposure grows. */
  readonly unlocked: { readonly value: ReadonlySet<string> };
}
