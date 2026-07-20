'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createBooking, getBooking, listDoctors, setDoctorStatus } from '@/lib/api';

const REGIONS = ['del', 'blr'];

// stand-in for a logged-in user — with real auth the backend would read this
// from the session/JWT instead of the request body
const DEMO_USER = 'demo-user';

const statusStyles = {
  available: 'bg-emerald-100 text-emerald-700',
  busy: 'bg-rose-100 text-rose-700',
  assigned: 'bg-emerald-100 text-emerald-700',
  queued: 'bg-amber-100 text-amber-700',
  pending: 'bg-sky-100 text-sky-700',
};

const WAITING = ['pending', 'queued'];

function Badge({ children }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusStyles[children] ?? 'bg-slate-100 text-slate-600'}`}
    >
      {children}
    </span>
  );
}

export default function Home() {
  const [region, setRegion] = useState('del');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [bookings, setBookings] = useState([]); // this session's bookings, newest first
  const [doctors, setDoctors] = useState([]);
  const [doctorsError, setDoctorsError] = useState(null);
  const bookingsRef = useRef(bookings);
  bookingsRef.current = bookings;

  const refreshDoctors = useCallback(async () => {
    try {
      setDoctors(await listDoctors(region));
      setDoctorsError(null);
    } catch (err) {
      setDoctorsError(err.message);
    }
  }, [region]);

  // poll the doctor roster
  useEffect(() => {
    refreshDoctors();
    const timer = setInterval(refreshDoctors, 3000);
    return () => clearInterval(timer);
  }, [refreshDoctors]);

  // poll queued bookings until they get assigned
  useEffect(() => {
    const timer = setInterval(async () => {
      const queued = bookingsRef.current.filter((b) => WAITING.includes(b.status));
      if (queued.length === 0) return;
      const updates = await Promise.all(
        queued.map((b) => getBooking(b.requestId).catch(() => null)),
      );
      setBookings((prev) =>
        prev.map((b) => {
          const fresh = updates.find((u) => u && u.requestId === b.requestId);
          return fresh ? { ...b, ...fresh } : b;
        }),
      );
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  async function handleBook(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await createBooking(DEMO_USER, region);
      setBookings((prev) => [{ ...result, userId: DEMO_USER, region }, ...prev]);
      refreshDoctors();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(doctor) {
    const next = doctor.status === 'available' ? 'busy' : 'available';
    try {
      await setDoctorStatus(doctor.id, next);
      // small delay so the event listener finishes the redis sync first
      setTimeout(refreshDoctors, 300);
    } catch (err) {
      setDoctorsError(err.message);
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl grow px-6 py-10 font-sans">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Doctor Booking</h1>
        <p className="mt-1 text-sm text-slate-500">
          Region-based allotment — instant assign when a doctor is free, FIFO queue when not.
        </p>
      </header>

      <div className="grid gap-8 md:grid-cols-2">
        {/* booking panel */}
        <section>
          <h2 className="mb-3 text-lg font-semibold">Book a doctor</h2>
          <form
            onSubmit={handleBook}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <label className="mb-1 block text-xs font-medium text-slate-500">Region</label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="mb-4 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-500"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-slate-900 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
            >
              {submitting ? 'Booking…' : 'Book'}
            </button>
            {error && <p className="mt-3 text-sm text-rose-600">{error}</p>}
          </form>

          <h3 className="mt-6 mb-2 text-sm font-semibold text-slate-500">This session</h3>
          <ul className="space-y-2">
            {bookings.length === 0 && (
              <li className="text-sm text-slate-400">No bookings yet.</li>
            )}
            {bookings.map((b) => (
              <li
                key={b.requestId}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm"
              >
                <div>
                  <span className="font-medium">{b.userId}</span>
                  <span className="ml-2 text-xs text-slate-400">{b.region}</span>
                  <div className="text-xs text-slate-400">{b.requestId.slice(0, 8)}…</div>
                </div>
                <div className="text-right">
                  <Badge>{b.status}</Badge>
                  <div className="mt-1 text-xs text-slate-500">
                    {b.status === 'assigned' && `doctor #${b.doctorId}`}
                    {WAITING.includes(b.status) && 'waiting…'}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* doctors panel */}
        <section>
          <h2 className="mb-3 text-lg font-semibold">
            Doctors in <span className="uppercase">{region}</span>
          </h2>
          <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
            {doctorsError && (
              <p className="px-2 py-3 text-sm text-rose-600">
                {doctorsError} — is the backend running on :3000?
              </p>
            )}
            {!doctorsError && doctors.length === 0 && (
              <p className="px-2 py-3 text-sm text-slate-400">
                No doctors found. Run <code className="font-mono">npm run seed</code> in backend/.
              </p>
            )}
            <ul className="divide-y divide-slate-100">
              {doctors.map((d) => (
                <li key={d.id} className="flex items-center justify-between px-2 py-3">
                  <div>
                    <div className="text-sm font-medium">{d.name}</div>
                    <div className="text-xs text-slate-400">
                      #{d.id} · {d.region}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge>{d.status}</Badge>
                    <button
                      onClick={() => handleToggle(d)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      set {d.status === 'available' ? 'busy' : 'available'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Toggling a doctor to available auto-assigns the oldest queued request in their region.
          </p>
        </section>
      </div>
    </main>
  );
}
