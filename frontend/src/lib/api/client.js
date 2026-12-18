const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || '/api/v1'
).replace(/\/$/, '');

export async function apiFetch(path, options = {}, getToken = null) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const headers = new Headers(options.headers || {});
  if (getToken) {
    const token = await getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  const url = normalizedPath.startsWith('/api/') ? normalizedPath : `${API_BASE_URL}${normalizedPath}`;
  return fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });
}
