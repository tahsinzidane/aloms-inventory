export function newId(): string {
  const c = globalThis.crypto as unknown as
    | { randomUUID?: () => string; getRandomValues?: (a: Uint8Array) => void }
    | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
