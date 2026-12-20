'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import MainEventCard from '../../components/MainEventCard';

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/v1/events', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || 'Could not load campus events.');
        setEvents(data.data || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="min-h-screen bg-[#FFFDF5] px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-xs font-black uppercase tracking-widest text-[#E11D48]">Campus calendar</p><h1 className="mt-2 text-4xl font-black">Events</h1><p className="mt-2 text-sm text-neutral-600">Approved events from the Afterclass community.</p></div>
          <Link href="/login?role=club_lead" className="rounded-xl border-2 border-black bg-[#E11D48] px-4 py-2 text-sm font-black text-white">Submit an event</Link>
        </div>
        {loading ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading events">{[1, 2, 3].map((item) => <div key={item} className="h-72 animate-pulse rounded-3xl bg-rose-100" />)}</div>
          : error ? <div role="alert" className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-5 text-sm">{error}</div>
            : events.length === 0 ? <div className="rounded-2xl border-2 border-dashed border-neutral-300 bg-white p-10 text-center text-sm text-neutral-600">No approved events yet. Check back soon.</div>
              : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{events.filter((event) => event.status === 'approved').map((event) => <MainEventCard key={event.id} event={event} />)}</div>}
      </div>
    </main>
  );
}
