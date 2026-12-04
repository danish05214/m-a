/**
 * Simulated network latency so loaders/skeletons behave like they will against a real API.
 * Set the values to 0 to disable. Replace `simulateRequest` calls with real fetch calls later.
 */
export const MOCK_LATENCY_MS = {
  page: 750, // initial data load when a page opens
  save: 650, // edit / import submit
};

export function simulateRequest<T>(value: T, ms = MOCK_LATENCY_MS.save): Promise<T> {
  if (ms <= 0) return Promise.resolve(value);
  const jitter = Math.round(Math.random() * 250);
  return new Promise((resolve) => setTimeout(() => resolve(value), ms + jitter));
}
