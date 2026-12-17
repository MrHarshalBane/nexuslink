export async function fetchApi(url, options = {}) {
  const token = localStorage.getItem('nexuslink_token');
  const headers = { ...(options.headers || {}) };
  let body = options.body;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body && !isFormData && typeof body !== 'string') {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
    body = JSON.stringify(body);
  } else if (typeof body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) headers['Authorization'] = `Bearer ${token}`;

  return fetch(url, { ...options, headers, body });
}

export async function apiJson(url, options = {}) {
  const response = await fetchApi(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export async function apiGet(url) {
  return apiJson(url);
}

export async function apiPost(url, body) {
  return apiJson(url, { method: 'POST', body });
}

export async function apiPatch(url, body) {
  return apiJson(url, { method: 'PATCH', body });
}
