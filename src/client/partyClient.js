const roomKey = (code) => 'sseudam-room-' + code;

export function inviteCode() {
  const code = new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? '';
  return /^[A-Z2-9]{6}$/.test(code) ? code : '';
}

export function savedRoom(code) {
  if (!code) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(roomKey(code)));
    return saved?.code === code && typeof saved.token === 'string' && typeof saved.playerId === 'string' ? saved : null;
  } catch {
    return null;
  }
}

export function rememberRoom(session, code = session.code) {
  try {
    if (session) sessionStorage.setItem(roomKey(code), JSON.stringify(session));
    else sessionStorage.removeItem(roomKey(code));
  } catch {
    // The in-memory session still works when browser storage is unavailable.
  }
  const url = new URL(window.location.href);
  if (session) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  window.history.replaceState(null, '', url);
}

function endpoint(path, session) {
  return '/api/rooms' + (session ? '/' + session.code : '') + path;
}

function authHeaders(session) {
  return session ? { Authorization: 'Bearer ' + session.token } : {};
}

export async function partyRequest(path, body, session, keepalive = false) {
  const response = await fetch(endpoint(path, session), {
    method: 'POST', keepalive,
    headers: { 'Content-Type': 'application/json', ...authHeaders(session) },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || '방에 연결하지 못했어요.');
  return data;
}

export async function watchRoom(session, signal, onState) {
  const response = await fetch(endpoint('/events', session), {
    headers: { Accept: 'text/event-stream', ...authHeaders(session) }, signal,
  });
  if (response.status === 404 || response.status === 403) return false;
  if (!response.ok || !response.body) throw new Error('방 연결이 끊겼어요.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const eventData = [];
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const line of lines) {
        if (line === '') {
          if (eventData.length) onState(JSON.parse(eventData.join('\n')));
          eventData.length = 0;
        } else if (line.startsWith('data:')) {
          eventData.push(line.slice(5).replace(/^ /, ''));
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
  return true;
}
