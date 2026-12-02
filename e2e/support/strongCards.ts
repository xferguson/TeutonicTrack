import type { Page } from '@playwright/test';
import threads from '../../data/sample/threads.json' with { type: 'json' };
import { seedEntries } from './idb';

/** Give every sample thread strong, not-yet-due cards in German and Dutch (the default languages), so the Loom frays them. */
export async function seedStrongCards(page: Page) {
  const due = new Date(Date.now() + 30 * 864e5).toISOString();
  const last = new Date().toISOString();
  const cards = (threads as { id: string }[]).flatMap((t) =>
    ['de', 'nl'].map((lang) => ({
      id: `${t.id}:${lang}`,
      threadId: t.id,
      lang,
      due,
      stability: 40,
      difficulty: 5,
      scheduled_days: 30,
      learning_steps: 0,
      reps: 5,
      lapses: 0,
      state: 2,
      last_review: last,
    })),
  );
  await seedEntries(
    page,
    'cards',
    cards.map((c) => [c.id, c]),
  );
}
