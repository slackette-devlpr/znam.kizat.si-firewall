// Preprost odjemalec za REST API (lokalni strežnik ali Vercel funkcije).
// Prijava poteka prek HttpOnly piškotka, zato žeton ni shranjen v JavaScriptu.
export async function api(method, path, body) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'include',
  });

  if (!res.ok) {
    let message = 'Prišlo je do napake na strežniku.';
    try {
      const data = await res.json();
      if (data && data.error) message = data.error;
    } catch {
      /* telo ni JSON */
    }
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  if (res.status === 204) return null;
  return res.json();
}
