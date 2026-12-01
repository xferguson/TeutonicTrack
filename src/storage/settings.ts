import { getDB } from './db';

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const value = await (await getDB()).get('settings', key);
  return value === undefined ? fallback : (value as T);
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await (await getDB()).put('settings', value, key);
}

export async function deleteSetting(key: string): Promise<void> {
  await (await getDB()).delete('settings', key);
}
