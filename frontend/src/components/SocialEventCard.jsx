'use client';

import React, { useState } from 'react';
import { MapPin, Clock, X, ArrowUpRight } from 'lucide-react';

export default function SocialEventCard({ event }) {
  const [showJoinModal, setShowJoinModal] = useState(false);

  const parseDate = (dateStr) => {
    if (!dateStr) return { day: '20', month: 'NOV' };
    const parts = dateStr.replace(',', '').split(' ');
    let day = '20';
    let month = 'NOV';
    for (const part of parts) {
      if (!isNaN(parseInt(part, 10)) && parseInt(part, 10) < 32) {
        day = part;
      } else if (part.length >= 3 && isNaN(parseInt(part, 10)) && !part.includes('202')) {
        month = part.toUpperCase().slice(0, 3);
      }
    }
    return { day, month };
  };

  const { day, month } = parseDate(event.date);

  return (
    <>
      <div className="relative w-full max-w-[360px] mx-auto group select-none">
        {/* Tilted Neo-Brutalist Backing Card */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-[24px] bg-[#E11D48] border-[2.5px] border-[#881337] -rotate-[2deg] translate-y-1 pointer-events-none transition-transform duration-300 group-hover:-rotate-[3deg]"
        />

        {/* Main Compact 4:5 Fused Image Card */}
        <div className="relative w-full aspect-[4/5] rounded-[24px] border-[2.5px] border-[#881337] shadow-[5px_5px_0px_#881337] overflow-hidden bg-gradient-to-br from-[#881337] via-[#BE123C] to-[#111312] transition-transform duration-300 group-hover:-translate-y-1">
          {event.image ? (
            <img
              src={event.image}
              alt={event.title}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-5 text-center">
              <span className="font-arc-display text-2xl sm:text-3xl font-black text-white/90 leading-tight">
                {event.title}
              </span>
            </div>
          )}

          {/* Clean Top Bar: Date Sticker + Category Badge (No Heart Icon) */}
          <div className="absolute inset-x-0 top-0 p-2.5 flex items-start justify-between gap-2 z-10">
            <div className="bg-white p-[3px] rounded-[11px] border-2 border-[#881337] shadow-[2px_2px_0px_#881337] -rotate-[3deg] shrink-0">
              <div className="w-9 h-9 rounded-[7px] bg-[#E11D48] flex flex-col items-center justify-center text-white">
                <span className="font-arc-display text-sm font-black leading-none text-[#FEF08A]">{day}</span>
                <span className="font-arc-mono text-[7.5px] font-bold tracking-widest uppercase leading-none mt-0.5">{month}</span>
              </div>
            </div>

            <span className="font-arc-mono text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#FEF08A] text-[#881337] border-2 border-[#881337] shadow-[2px_2px_0px_#881337] truncate max-w-[130px]">
              {event.badge || event.category || 'EVENT'}
            </span>
          </div>

          {/* Compact Bottom Overlay with Clear Details */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/90 to-transparent pt-12 px-3 pb-3 flex flex-col gap-1.5">
            <h3 className="font-arc-display text-[15px] sm:text-base font-black text-white leading-tight line-clamp-1">
              {event.title}
            </h3>

            <div className="space-y-0.5">
              {(event.venue || event.location) && (
                <p className="flex items-center gap-1 text-[11px] font-medium text-neutral-200 truncate">
                  <MapPin size={11} className="shrink-0 text-[#FEF08A]" />
                  <span className="truncate">{event.venue || event.location}</span>
                </p>
              )}
              {event.time && (
                <p className="flex items-center gap-1 text-[11px] font-medium text-neutral-300 truncate">
                  <Clock size={11} className="shrink-0 text-[#FEF08A]" />
                  <span className="truncate">{event.date} · {event.time}</span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1.5 mt-0.5 border-t border-white/15">
              <span className="font-arc-mono text-[9px] font-bold uppercase tracking-wider text-neutral-300 truncate">
                {event.club || 'Afterclass'}
              </span>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowJoinModal(true);
                }}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white font-arc-display text-[10.5px] font-black uppercase tracking-wider border border-[#FEF08A] flex items-center gap-0.5 transition-all active:scale-95 cursor-pointer"
              >
                <span>Join</span>
                <ArrowUpRight size={11} className="stroke-[2.8]" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* WhatsApp Join Modal */}
      {showJoinModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setShowJoinModal(false)}
        >
          <div
            className="w-full max-w-[380px] bg-white rounded-[32px] p-6 sm:p-7 shadow-[0_25px_60px_rgba(0,0,0,0.35)] relative border-2 border-[#881337] flex flex-col items-center text-center font-arc-display"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowJoinModal(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#FFF1F2] hover:bg-[#E11D48] text-[#E11D48] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              aria-label="Close"
            >
              <X size={16} className="stroke-[2.5]" />
            </button>

            <span className="font-arc-mono text-[10px] font-bold uppercase tracking-widest text-[#881337] bg-[#FEF08A] px-3 py-0.5 rounded-full border border-[#881337] mb-2 mt-2">
              {event.badge || 'Campus Event'}
            </span>

            <h4 className="font-extrabold text-xl text-[#0F172A] leading-snug mb-1">
              {event.title}
            </h4>

            <p className="font-sans text-xs text-[#64748B] font-medium mb-4">
              {event.date}{event.time ? ` · ${event.time}` : ''}{event.venue ? ` · ${event.venue}` : ''}
            </p>

            {event.description && (
              <p className="font-sans text-xs text-[#334155] leading-relaxed mb-5">
                {event.description}
              </p>
            )}

            <a
              href={event.whatsappGroup || `https://wa.me/?text=${encodeURIComponent(`Hi! I'd like to join ${event.title} on Afterclass.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-[#25D366] hover:bg-[#1ebe5d] active:scale-[0.98] text-white font-extrabold text-sm py-3 px-6 rounded-2xl flex items-center justify-center gap-2 border-2 border-[#881337] shadow-[3px_3px_0px_#881337] transition-all cursor-pointer"
            >
              <span>Join WhatsApp Group</span>
            </a>
          </div>
        </div>
      )}
    </>
  );
}
