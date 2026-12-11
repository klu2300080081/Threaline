export async function api(path, { method = 'GET', data, signal } = {}) {
  const token = sessionStorage.getItem('threadline-token');
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (data !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`/api${path}`, { method, headers, signal, body: data === undefined ? undefined : JSON.stringify(data) });
  if (response.status === 204) return;
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.message || 'Request failed.');
    error.status = response.status;
    throw error;
  }
  return payload;
}

export const money = paise => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: paise % 100 ? 2 : 0,
}).format(paise);

export function track(account, type, product) {
  if (account?.role === 'customer') {
    api('/history', { method: 'POST', data: { type, product } }).catch(error => console.warn('Browsing history:', error.message));
  }
}
