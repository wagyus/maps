/** Returns a function that computes its value on first call, then reuses it. */
export function lazy<T>(create: () => T): () => T {
  let cached: { value: T } | undefined;
  return () => (cached ??= { value: create() }).value;
}
