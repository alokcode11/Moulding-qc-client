const base = '/api/v1';

export async function api(path, { signal, body, method = body === undefined ? 'GET' : 'POST' } = {}) {
  const write = body !== undefined;
  let response;
  try {
    response = await fetch(base + path, {
      signal,
      method,
      credentials: 'same-origin',
      headers: write ? { 'Content-Type': 'application/json' } : undefined,
      body: write ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Connection interrupted. Check that the backend is running on port 4000.');
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The QC API did not respond. Check that the backend is running on port 4000.');
  }
  const payload = await response.json();
  if (response.status === 401 && path.startsWith('/auth/') && payload.error === 'Use a seeded demo identity.') {
    throw new Error('An older server is running. Restart it with npm start from the server folder, then refresh this page.');
  }
  if (response.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('pg-session-ended'));
  if (!response.ok) throw new Error(payload.error || 'The backend could not complete the request.');
  return payload;
}
