'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import MainEventCard from '../components/MainEventCard';
import PhoneClubCard from '../components/PhoneClubCard';
import DhandaCard from '../components/DhandaCard';

const sections = [
  { key: 'events', title: 'Campus events', href: '/events' },
  { key: 'clubs', title: 'Find your people', href: '/clubs' },
  { key: 'businesses', title: 'Student businesses', href: '/dhanda' },
];

export default function HomePage() {
  const [content, setContent] = useState({ events: [], clubs: [], businesses: [], notices: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetch('/api/v1/events', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/v1/clubs', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/v1/dhanda/businesses', { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/v1/notices', { cache: 'no-store' }).then((r) => r.json()),
    ]).then((results) => {
      if (!active) return;
      const value = (index, key) => results[index].status === 'fulfilled' ? results[index].value[key] || [] : [];
      setContent({ events: value(0, 'data'), clubs: value(1, 'data'), businesses: value(2, 'data'), notices: value(3, 'data') });
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const eventItems = content.events.filter((item) => item.status === 'approved').slice(0, 3);
  const clubItems = content.clubs.slice(0, 4);
  const businessItems = content.businesses.filter((item) => item.status !== 'paused').slice(0, 3);

  return (
    <main className="min-h-screen bg-[#FFFDF5] text-neutral-950">
      <section className="bg-[#E11D48] px-5 py-16 text-white sm:py-24">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-white/80">Your campus, after class</p>
          <h1 className="mt-4 max-w-3xl text-5xl font-black leading-[1.02] sm:text-7xl">Find what’s happening at Amity.</h1>
          <p className="mt-5 max-w-xl text-base text-white/85">Events, clubs, campus notices, and student-run businesses in one place.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/events" className="rounded-xl border-2 border-black bg-white px-5 py-3 text-sm font-black text-black">Explore events</Link><Link href="/clubs" className="rounded-xl border-2 border-black bg-black px-5 py-3 text-sm font-black text-white">Find a club</Link></div>
        </div>
      </section>
      <div className="mx-auto max-w-7xl space-y-14 px-5 py-12 sm:px-8">
        {content.notices.length > 0 && <section aria-label="Latest notices" className="rounded-2xl border-2 border-black bg-white p-5 shadow-[4px_4px_0_#000]"><p className="text-xs font-black uppercase tracking-widest text-[#E11D48]">Latest notice</p><h2 className="mt-2 text-xl font-black">{content.notices[0].title}</h2><p className="mt-1 text-sm text-neutral-600">{content.notices[0].excerpt || content.notices[0].content}</p><Link href="/notices" className="mt-3 inline-block text-sm font-black underline">All notices</Link></section>}
        {sections.map((section) => {
          const items = section.key === 'events' ? eventItems : section.key === 'clubs' ? clubItems : businessItems;
          return <section key={section.key}>
            <div className="mb-5 flex items-end justify-between gap-3"><h2 className="text-2xl font-black sm:text-3xl">{section.title}</h2><Link href={section.href} className="text-sm font-black text-[#E11D48] underline">View all</Link></div>
            {loading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-56 animate-pulse rounded-2xl bg-rose-100" />)}</div>
              : items.length === 0 ? <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-7 text-sm text-neutral-600">Nothing to show yet.</div>
                : <div className="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => section.key === 'events' ? <MainEventCard key={item.id} event={item} /> : section.key === 'clubs' ? <PhoneClubCard key={item.id} club={item} /> : <DhandaCard key={item.id} business={item} />)}</div>}
          </section>;
        })}
      </div>
    </main>
  );
}
