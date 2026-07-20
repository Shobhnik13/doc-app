// All calls go through the Next.js rewrite proxy (/api/* → express backend).

async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `request failed (${res.status})`);
  return data;
}

export const createBooking = (userId, region) =>
  request('/bookings', { method: 'POST', body: JSON.stringify({ userId, region }) });

export const getBooking = (requestId) => request(`/bookings/${requestId}`);

export const listDoctors = (region) =>
  request(region ? `/doctors?region=${region}` : '/doctors');

export const setDoctorStatus = (id, status) =>
  request(`/doctors/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
