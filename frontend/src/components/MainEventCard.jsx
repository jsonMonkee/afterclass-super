'use client';

import React, { useState } from 'react';
import { Calendar, MapPin, Share2, Check, ArrowUpRight, Users } from 'lucide-react';

export default function MainEventCard({ event }) {
  const [copied, setCopied] = useState(false);
  const accent = event.accentColor || '#E11D48';

  const parseDate = (dateStr) => {
    if (!dateStr) return { day: '20', month: 'NOV' };
    const parts = dateStr.replace(',', '').split(' ');
    let day = '20';
    let month = 'NOV';
    for (const part of parts) {
      if (!isNaN(parseInt(part)) && parseInt(part) < 32) {
        day = part;
      } else if (part.length >= 3 && isNaN(parseInt(part)) && !part.includes('202')) {
        month = part.toUpperCase().slice(0, 3);
      }
    }
    return { day, month };
  };

  const { day, month } = parseDate(event.date);
  const startTime = event.time ? event.time.split('-')[0].trim() : '4 PM';

  const handleShare = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.origin + `/events/${event.id || ''}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="relative w-full max-w-[400px] mx-auto pt-4 pb-2 px-1 select-none font-sans">
      {/* Offset tilted crimson/accent card behind */}
      <div
        className="absolute inset-x-2 top-6 bottom-0 rounded-[28px] -rotate-2"
        style={{ backgroundColor: accent }}
      />

      {/* Main Card */}
      <div className="relative bg-[#FFFDF5] text-black rounded-[28px] border-[2.5px] border-[#881337] p-5 sm:p-6 shadow-[4px_4px_0px_#881337]">
        {/* Top Row: Tilted Date Stamp + Badge + Share */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div
            className="-mt-10 -ml-2 w-16 h-16 rounded-2xl border-[2.5px] border-[#881337] bg-white p-1 shadow-[3px_3px_0px_#881337] -rotate-6 flex items-center justify-center"
          >
            <div
              className="w-full h-full rounded-xl flex flex-col items-center justify-center text-white"
              style={{ backgroundColor: accent }}
            >
              <span className="text-xl font-black leading-none text-[#FDE047]">{day}</span>
              <span className="text-[10px] font-black tracking-wider uppercase">{month}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {event.badge && (
              <span className="px-3 py-1 rounded-full border-2 border-[#881337] bg-[#FEF08A] text-[#881337] text-[10px] font-black uppercase tracking-wider shadow-[2px_2px_0px_#881337]">
                {event.badge}
              </span>
            )}
            <button
              type="button"
              onClick={handleShare}
              className="w-8 h-8 rounded-full border-2 border-[#881337] bg-white text-[#881337] flex items-center justify-center shadow-[2px_2px_0px_#881337] cursor-pointer hover:scale-105 transition-transform"
              aria-label="Share event"
            >
              {copied ? <Check size={14} className="text-emerald-600" /> : <Share2 size={14} />}
            </button>
          </div>
        </div>

        {/* Title + Accent Underline */}
        <h3 className="font-arc-display text-xl sm:text-2xl font-black text-black leading-tight">
          {event.title || 'AmiFIESTA: Eastern India Inter-College Fest'}
        </h3>
        <div className="w-24 h-1 rounded-full mt-2 mb-3" style={{ backgroundColor: accent }} />

        {/* Description */}
        <p className="text-xs sm:text-sm text-black/75 line-clamp-2 leading-relaxed mb-4">
          {event.description || 'The annual cultural flagship of Amity University Kolkata. 3 days of battles, showcases & more.'}
        </p>

        {/* Event Schedule Box */}
        <div className="rounded-2xl border-2 border-[#881337] bg-white p-3.5 shadow-[3px_3px_0px_#881337] flex items-center gap-3 mb-5">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${accent}18`, color: accent }}
          >
            <Calendar size={18} />
          </div>
          <div className="min-w-0 text-xs">
            <p className="font-black uppercase tracking-wider text-[10px]" style={{ color: accent }}>
              EVENT SCHEDULE:
            </p>
            <p className="font-bold text-black truncate">
              {event.date || 'Fri Nov'} · {startTime}
            </p>
            <p className="text-black/70 flex items-center gap-1 truncate mt-0.5">
              <MapPin size={11} className="shrink-0" style={{ color: accent }} />
              <span className="truncate">{event.location || 'Main Auditorium, Block A'}</span>
            </p>
          </div>
        </div>

        {/* Bottom Row: Organizer + Join Event Button */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#881337] min-w-0">
            <Users size={14} className="shrink-0" />
            <span className="truncate underline decoration-1 underline-offset-4">
              {event.organizer || 'Cultural Affairs Council'}
            </span>
          </div>

          <a
            href={event.redirectUrl || '#'}
            target={event.redirectUrl ? '_blank' : undefined}
            rel={event.redirectUrl ? 'noreferrer' : undefined}
            onClick={(e) => !event.redirectUrl && e.preventDefault()}
            className="px-4 py-2.5 rounded-xl border-2 border-[#881337] text-white font-black text-xs uppercase tracking-wide shadow-[3px_3px_0px_#881337] flex items-center gap-1 shrink-0 hover:translate-y-[-1px] transition-transform"
            style={{ backgroundColor: accent }}
          >
            JOIN EVENT <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
    </div>
  );
}