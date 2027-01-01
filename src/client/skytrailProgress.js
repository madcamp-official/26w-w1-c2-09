export function createSkytrailProgress(account, onError) {
  const key = `sseudam.park.progress.${account.id}`;
  let revision = account.revision;
  let pending;
  let sending;
  let retry;
  let stopped = false;

  function read() {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }

  const cached = read();
  if (cached?.id !== account.saveId && cached?.progress
      && (cached.revision === revision || cached.follows === account.saveId && account.saveId !== null)) pending = cached;
  if (pending) pending.revision = revision;
  const restored = pending?.progress ?? account.progress;
  let last = JSON.stringify(restored);

  function keep() {
    try { localStorage.setItem(key, JSON.stringify(pending)); } catch { /* The server can still save the game. */ }
  }

  async function flush() {
    if (stopped || sending || !pending) return;
    clearTimeout(retry);
    const record = pending;
    sending = record;
    try {
      const response = await fetch('/api/park/progress', {
        method: 'PUT', keepalive: true,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${account.token}` },
        body: JSON.stringify({ revision, saveId: record.id, progress: record.progress }),
      });
      if ([400, 401, 409].includes(response.status)) {
        const { message } = await response.json();
        if (!stopped) onError(message, response.status !== 400);
        return;
      }
      if (!response.ok) throw new Error();
      revision = (await response.json()).revision;
    } catch {
      if (!stopped) retry = setTimeout(flush, 1400);
      return;
    } finally {
      sending = null;
    }
    if (pending === record) {
      pending = null;
      try { if (read()?.id === record.id) localStorage.removeItem(key); } catch { /* Already saved. */ }
    } else {
      pending.revision = revision;
      pending.follows = null;
      if (!stopped) keep();
    }
    if (!stopped) onError('');
    flush();
  }

  return {
    restored,
    start() { stopped = false; },
    save(progress) {
      const snapshot = JSON.stringify(progress);
      if (snapshot !== last) {
        last = snapshot;
        const bytes = [...crypto.getRandomValues(new Uint8Array(16))];
        const hex = bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('');
        const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
        pending = { id, revision, follows: sending?.id ?? null, progress };
        keep();
      }
      flush();
    },
    stop() { stopped = true; clearTimeout(retry); },
  };
}
