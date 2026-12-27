'use client';

import React, { useState } from 'react';
import { Users, X, Copy, Check, ExternalLink } from 'lucide-react';

function InstagramIcon({ size = 16, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function formatInstagramHandle(raw = '') {
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/\/.*$/, '')
    .replace(/^@+/, '');
}

function formatFollowers(val) {
  if (val === null || val === undefined || val === '') return '0';
  const str = String(val).trim();
  if (/[kKmM]/.test(str)) return str.toUpperCase();
  const num = Number(str.replace(/,/g, ''));
  if (Number.isNaN(num)) return str;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
}

export default function CreatorCard({ creator }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handle = formatInstagramHandle(creator.instagram || creator.name || '');
  const displayHandle = handle ? `@${handle}` : '@creator';
  const instagramUrl = handle ? `https://instagram.com/${handle}` : 'https://instagram.com';
  const imageSrc = creator.image || creator.logo || '';
  const followers = formatFollowers(creator.followers ?? creator.membersCount ?? 0);
  const description = creator.description || creator.tagline || 'Campus creator on Afterclass.';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayHandle);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative w-[225px] sm:w-[240px] aspect-square shrink-0 snap-start rounded-[24px] bg-white border-2 border-[#881337] shadow-[4px_4px_0px_#881337] hover:shadow-[6px_6px_0px_#881337] hover:-translate-y-1 transition-all duration-200 p-4 flex flex-col items-center justify-center text-center cursor-pointer"
      >
        {/* 1:1 Circular Image */}
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-[#881337] shadow-[2px_2px_0px_#881337] overflow-hidden bg-[#FFF1F2] flex items-center justify-center mb-2.5 shrink-0 group-hover:scale-105 transition-transform">
          {imageSrc && !imgFailed ? (
            <img
              src={imageSrc}
              alt={displayHandle}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <InstagramIcon size={24} className="text-[#E11D48]" />
          )}
        </div>

        {/* Instagram Handle */}
        <h3 className="font-arc-display text-sm sm:text-base font-black text-[#881337] tracking-tight flex items-center justify-center gap-1 max-w-full">
          <InstagramIcon size={13} className="text-[#E11D48] shrink-0" />
          <span className="truncate">{displayHandle}</span>
          {creator.verified && (
            <img
              src="https://cdn-icons-png.flaticon.com/512/8358886.png"
              alt="Verified"
              className="w-3.5 h-3.5 shrink-0 inline-block"
            />
          )}
        </h3>

        {/* Description preview */}
        <p className="font-sans text-[11px] font-medium text-[#475569] mt-1 line-clamp-2 leading-snug max-w-[195px]">
          {description}
        </p>

        {/* Niches (up to 3) */}
        {Array.isArray(creator.niches) && creator.niches.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1 max-w-[200px]">
            {creator.niches.slice(0, 3).map((niche) => (
              <span
                key={niche}
                className="px-2 py-0.5 rounded-full bg-[#FFF1F2] text-[#881337] border border-[#881337]/25 font-sans text-[9.5px] font-bold tracking-tight"
              >
                {niche}
              </span>
            ))}
          </div>
        )}

        {/* Followers */}
        <div className="mt-2 inline-flex items-center gap-1 bg-[#FEF08A] text-[#881337] px-2.5 py-0.5 rounded-full border border-[#881337] font-arc-mono text-[10px] font-extrabold uppercase tracking-wider">
          <Users size={10} className="stroke-[2.5]" />
          <span>{followers} Followers</span>
        </div>
      </button>

      {/* Creator Bio & Action Modal */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[360px] rounded-[28px] bg-[#FFFDF5] border-2 border-black shadow-[6px_6px_0px_#000000] p-6 text-center text-[#0F172A]"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white hover:bg-[#FEF08A] border-2 border-black flex items-center justify-center cursor-pointer transition-colors"
            >
              <X size={16} className="stroke-[2.5]" />
            </button>

            <div className="w-20 h-20 mx-auto rounded-full border-2 border-black shadow-[3px_3px_0px_#000000] overflow-hidden bg-[#FFF1F2] flex items-center justify-center mb-3">
              {imageSrc && !imgFailed ? (
                <img
                  src={imageSrc}
                  alt={displayHandle}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <InstagramIcon size={28} className="text-[#E11D48]" />
              )}
            </div>

            <h3 className="font-arc-display text-xl font-black text-[#881337] flex items-center justify-center gap-1.5">
              <InstagramIcon size={16} className="text-[#E11D48]" />
              <span>{displayHandle}</span>
              {creator.verified && (
                <img
                  src="https://cdn-icons-png.flaticon.com/512/8358886.png"
                  alt="Verified"
                  className="w-4 h-4 shrink-0 inline-block"
                />
              )}
            </h3>

            <div className="mt-2 inline-flex items-center gap-1 bg-[#FEF08A] text-[#881337] px-3 py-0.5 rounded-full border border-[#881337] font-arc-mono text-[10.5px] font-extrabold uppercase">
              <Users size={11} className="stroke-[2.5]" />
              <span>{followers} Followers</span>
            </div>

            {Array.isArray(creator.niches) && creator.niches.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                {creator.niches.slice(0, 3).map((niche) => (
                  <span
                    key={niche}
                    className="px-2.5 py-0.5 rounded-full bg-[#FFF1F2] text-[#881337] border border-[#881337]/30 font-sans text-[10.5px] font-bold"
                  >
                    {niche}
                  </span>
                ))}
              </div>
            )}

            <p className="font-sans text-xs sm:text-sm font-medium text-[#334155] mt-3.5 leading-relaxed">
              {description}
            </p>

            {/* 2 Actions: Visit Instagram & Copy Profile ID */}
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 bg-[#E11D48] hover:bg-[#BE123C] text-white font-arc-display text-xs font-black py-2.5 px-3 rounded-xl border-2 border-black shadow-[3px_3px_0px_#000000] hover:-translate-y-0.5 transition-all"
              >
                <ExternalLink size={14} className="stroke-[2.5]" />
                <span>Visit Insta</span>
              </a>

              <button
                type="button"
                onClick={handleCopy}
                className={`inline-flex items-center justify-center gap-1.5 font-arc-display text-xs font-black py-2.5 px-3 rounded-xl border-2 border-black shadow-[3px_3px_0px_#000000] hover:-translate-y-0.5 transition-all cursor-pointer ${
                  copied ? 'bg-[#86EFAC] text-black' : 'bg-[#FEF08A] hover:bg-white text-black'
                }`}
              >
                {copied ? <Check size={14} className="stroke-[2.8]" /> : <Copy size={14} className="stroke-[2.5]" />}
                <span>{copied ? 'Copied!' : 'Copy ID'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
