const KEY = 'pgs:venue:metrics';
export function track(event: string, payload?: object): void {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    const events = Array.isArray(parsed) ? parsed.slice(-99) : [];
    events.push({ event, payload, timestamp: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(events));
  } catch { /* Metrics are optional, including when storage is unavailable. */ }
}
