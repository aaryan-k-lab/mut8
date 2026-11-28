/** Storage adapter: chrome.storage.local inside the extension, localStorage on the web. */

const hasChrome = typeof chrome !== 'undefined' && !!chrome?.storage?.local;

export async function loadJSON<T>(key: string): Promise<T | null> {
  try {
    if (hasChrome) {
      const res = await chrome.storage.local.get(key);
      return (res?.[key] as T) ?? null;
    }
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function saveJSON(key: string, value: unknown): Promise<void> {
  try {
    if (hasChrome) await chrome.storage.local.set({ [key]: value });
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable: progression stays in memory for this session */
  }
}

export async function removeKey(key: string): Promise<void> {
  try {
    if (hasChrome) await chrome.storage.local.remove(key);
    else localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}
