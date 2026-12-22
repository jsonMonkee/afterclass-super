'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  ArrowRight, 
  Share2, 
  Check, 
  Copy,
  X, 
  Building2, 
  Phone, 
  ExternalLink,
  Sparkles,
  User,
  Tag
} from 'lucide-react';

const AVATAR_PATTERNS = [
  // 1. Diagonal Crimson & Gold Doodle Stripes
  {
    background: 'repeating-linear-gradient(45deg, #E11D48 0px, #E11D48 6px, #FEF08A 6px, #FEF08A 12px)'
  },
  // 2. Conic Sunburst (Zomato / Food warm vibe)
  {
    background: 'repeating-conic-gradient(from 0deg, #E11D48 0deg 20deg, #FB923C 20deg 40deg, #FEF08A 40deg 60deg)'
  },
  // 3. Electric Violet & Cyan Gradient
  {
    background: 'linear-gradient(135deg, #6366F1 0%, #EC4899 50%, #06B6D4 100%)'
  },
  // 4. Checker / Dotted Conic (Black & Cream)
  {
    background: 'repeating-conic-gradient(from 15deg, #0F172A 0deg 15deg, #FEF08A 15deg 30deg)'
  },
  // 5. Sunset Rose & Amber
  {
    background: 'linear-gradient(45deg, #F59E0B 0%, #E11D48 50%, #881337 100%)'
  },
  // 6. Fresh Emerald & Citrus Swirl (Swiggy / Herbal vibe)
  {
    background: 'repeating-conic-gradient(from 0deg, #10B981 0deg 24deg, #FEF08A 24deg 48deg, #FB923C 48deg 72deg)'
  }
];

export default function DhandaCard({ business }) {
  const [copied, setCopied] = useState(false);
  const [showExploreModal, setShowExploreModal] = useState(false);
  const [mounted, setMounted] = useState(false);

  const idNum = parseInt(String(business?.id || '').replace(/\D/g, ''), 10);
  const patternIndex = Number.isFinite(idNum) && idNum > 0
    ? (idNum - 1) % AVATAR_PATTERNS.length
    : 0;
  const avatarPatternStyle = AVATAR_PATTERNS[patternIndex];

  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock body scrolling when Explore modal is open
  useEffect(() => {
    if (showExploreModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showExploreModal]);

  const handleShare = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.origin + `/dhanda#${business.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div id={business.id} className="relative w-full h-full max-w-[360px] mx-auto group select-none">
      {/* Main Ticket / Coupon Stub Card with Scalloped Stamp Bottom */}
      <div className="relative h-full bg-white rounded-t-[22px] border-[2.5px] border-b-0 border-[#E11D48] shadow-[4px_0px_0px_#881337] flex flex-col font-arc-display transition-all duration-200 group-hover:-translate-y-1">
        {/* 1. TOP TICKET SECTION: Strict 16:9 Cover Banner + Logo + Info */}
        <div className="p-3.5 sm:p-4 pb-3 flex-1 flex flex-col items-center text-center">
          <div className="relative aspect-[16/9] w-full rounded-[14px] overflow-hidden bg-slate-100 border border-[#881337]/15 shrink-0">
            {business.image ? (
              <img
                src={business.image}
                alt={business.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#FFF1F2] via-[#FEF08A]/50 to-[#FFE4E6] flex items-center justify-center">
                <span className="text-4xl">{business.icon || '💼'}</span>
              </div>
            )}

            {/* Share button */}
            <button
              onClick={handleShare}
              aria-label="Share business link"
              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/95 backdrop-blur-md flex items-center justify-center text-[#E11D48] hover:bg-white shadow-sm cursor-pointer transition-transform hover:scale-110 active:scale-95"
            >
              {copied ? <Check size={14} className="text-emerald-600 stroke-[2.5]" /> : <Share2 size={14} className="stroke-[2.2]" />}
            </button>
          </div>

          {/* Centralized Circular DP: Unique patterned ring per card */}
          <div
            style={avatarPatternStyle}
            className="relative w-18 h-18 sm:w-20 sm:h-20 rounded-full p-[3.5px] shadow-[0_8px_20px_rgba(0,0,0,0.18)] -mt-10 sm:-mt-11 mb-2 z-20 transition-transform duration-300 group-hover:scale-105 shrink-0"
          >
            <div className="w-full h-full rounded-full border-[2.5px] border-white bg-white overflow-hidden flex items-center justify-center">
              {business.logo ? (
                <img
                  src={business.logo}
                  alt={business.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-2xl sm:text-3xl">{business.icon || '💼'}</span>
              )}
            </div>
          </div>

          {/* Category & Price Badges */}
          <div className="flex items-center justify-center gap-1.5 mb-1.5 max-w-full overflow-hidden">
            <span className="font-sans text-[10px] font-bold text-[#E11D48] uppercase tracking-wider bg-[#FFF1F2] px-2.5 py-0.5 rounded-full border border-[#FFE4E6] truncate max-w-[165px]">
              {business.category}
            </span>
            {business.priceRange && (
              <span className="font-sans text-[10px] font-bold text-[#475569] bg-slate-100 px-2.5 py-0.5 rounded-full shrink-0">
                {business.priceRange}
              </span>
            )}
          </div>

          {/* Startup Name (fixed single line) */}
          <h3 className="font-extrabold text-[19px] sm:text-[20px] text-[#000000] leading-snug truncate max-w-full group-hover:text-[#E11D48] transition-colors mb-0.5">
            {business.name}
          </h3>

          {/* Founder Line */}
          <p className="text-[#EA580C] text-xs font-bold flex items-center justify-center gap-1 mb-1.5 truncate max-w-full">
            <span>🚀</span>
            <span className="truncate">By {business.founder}</span>
          </p>

          {/* Tagline (locked 2-line min-height so every card aligns identically) */}
          <p className="font-sans text-xs text-[#475569] font-medium leading-snug line-clamp-2 min-h-[2.4em] px-1 max-w-[290px]">
            {business.tagline}
          </p>
        </div>

        {/* 2. PERFORATED TEAR LINE WITH PUNCHED SIDE NOTCHES */}
        <div className="relative flex items-center px-3">
          {/* Left semicircle notch */}
          <span
            aria-hidden="true"
            className="absolute -left-[13px] w-6 h-6 rounded-full bg-[#FFFDF5] border-r-[2.5px] border-[#E11D48] z-20"
          />
          {/* Dashed perforation line */}
          <div className="w-full border-t-2 border-dashed border-[#881337]/20" />
          {/* Right semicircle notch */}
          <span
            aria-hidden="true"
            className="absolute -right-[13px] w-6 h-6 rounded-full bg-[#FFFDF5] border-l-[2.5px] border-[#E11D48] z-20"
          />
        </div>

        {/* 3. BOTTOM TICKET STUB: Explore CTA */}
        <div className="p-3.5 sm:p-4 pt-3 flex items-center justify-between gap-2.5 mt-auto">
          <div className="min-w-0 text-left">
            <span className="block font-sans text-[9px] font-bold uppercase tracking-[0.14em] text-[#881337]/60">
              Campus Pass
            </span>
            <span className="block font-sans text-[11px] font-extrabold text-[#0F172A] truncate">
              {business.businessType || 'Student Venture'}
            </span>
          </div>

          <button
            onClick={() => setShowExploreModal(true)}
            className="shrink-0 bg-[#E11D48] hover:bg-[#BE123C] text-white font-arc-display font-extrabold text-[12.5px] tracking-wide py-2 px-5 rounded-xl border-2 border-[#881337] shadow-[3px_3px_0px_#881337] hover:translate-x-[1.5px] hover:translate-y-[1.5px] hover:shadow-[1.5px_1.5px_0px_#881337] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none flex items-center justify-center gap-1 transition-all duration-150 cursor-pointer select-none"
          >
            <span>Explore</span>
            <ArrowRight size={13} className="stroke-[2.8]" />
          </button>
        </div>

        {/* Scalloped / Stamp-Edge Bottom */}
        <div
          aria-hidden="true"
          className="absolute -bottom-[11px] -left-[2.5px] -right-[2.5px] h-[12px] pointer-events-none drop-shadow-[3px_3px_0px_#881337]"
          style={{
            backgroundRepeat: 'repeat-x',
            backgroundSize: '20px 12px',
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 12'%3E%3Cpath d='M0 0 H20 V2 C15 2, 15 10, 10 10 C5 10, 5 2, 0 2 Z' fill='%23FFFFFF' stroke='%23E11D48' stroke-width='2.2'/%3E%3Crect x='0' y='0' width='20' height='2.2' fill='%23FFFFFF'/%3E%3C/svg%3E\")"
          }}
        />
      </div>

      {/* ================= 4. EXPLORE MODAL: FULL BOARDING PASS / BAZAAR TICKET ================= */}
      {showExploreModal && mounted && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 overflow-y-auto"
          onClick={() => setShowExploreModal(false)}
        >
          <div
            className="relative w-full max-w-[390px] md:max-w-[820px] my-auto animate-nav-pop select-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Boarding Pass Container (Horizontal on desktop, Vertical on mobile) */}
            <div className="relative w-full bg-white rounded-t-[24px] md:rounded-[24px] border-[2.5px] border-b-0 md:border-b-[2.5px] border-[#E11D48] shadow-[6px_6px_0px_#881337] flex flex-col md:flex-row font-arc-display text-[#0F172A]">
              {/* Close Button */}
              <button
                onClick={() => setShowExploreModal(false)}
                className="absolute -top-3.5 -right-3.5 z-40 w-10 h-10 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95 border-2 border-[#881337] shadow-[2px_2px_0px_#881337]"
                aria-label="Close"
              >
                <X size={17} className="stroke-[2.8]" />
              </button>

              {/* LEFT / TOP STUB: 16:9 Cover Photo + Logo + Identity */}
              <div className="relative w-full md:w-[44%] p-4 sm:p-5 flex flex-col items-center text-center justify-center shrink-0">
                <div className="relative aspect-[16/9] w-full rounded-[16px] border border-[#881337]/15 overflow-hidden bg-slate-100">
                  {business.image ? (
                    <img
                      src={business.image}
                      alt={business.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#FFF1F2] via-[#FEF08A]/50 to-[#FFE4E6] flex items-center justify-center">
                      <span className="text-5xl">{business.icon || '💼'}</span>
                    </div>
                  )}
                  {business.badge && (
                    <span className="absolute top-2 left-2 font-sans text-[9.5px] font-black uppercase tracking-wider bg-[#FEF08A] text-[#881337] px-2.5 py-0.5 rounded-full border border-[#881337] shadow-xs">
                      {business.badge}
                    </span>
                  )}
                </div>

                {/* Overlapping Patterned Circular Logo */}
                <div
                  style={avatarPatternStyle}
                  className="relative w-18 h-18 sm:w-20 sm:h-20 rounded-full p-[3.5px] shadow-[0_8px_20px_rgba(0,0,0,0.18)] -mt-10 sm:-mt-11 mb-2 z-20 shrink-0"
                >
                  <div className="w-full h-full rounded-full border-[2.5px] border-white bg-white overflow-hidden flex items-center justify-center">
                    {business.logo || business.image ? (
                      <img
                        src={business.logo || business.image}
                        alt={`${business.name} Logo`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl sm:text-3xl">{business.icon || '💼'}</span>
                    )}
                  </div>
                </div>

                <h3 className="font-arc-display font-black text-xl sm:text-2xl text-[#0F172A] leading-tight tracking-tight px-1">
                  {business.name}
                </h3>
                <p className="text-[#EA580C] text-xs font-bold mt-0.5 mb-2.5">
                  🚀 By {business.founder}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {business.category && (
                    <span className="font-sans text-[10px] font-bold text-[#E11D48] uppercase tracking-wider bg-[#FFF1F2] px-2.5 py-0.5 rounded-full border border-[#FFE4E6]">
                      {business.category}
                    </span>
                  )}
                  {business.priceRange && (
                    <span className="font-sans text-[10px] font-bold text-[#475569] bg-slate-100 px-2.5 py-0.5 rounded-full">
                      {business.priceRange}
                    </span>
                  )}
                </div>
              </div>

              {/* PERFORATED TEAR LINE WITH PUNCHED NOTCHES (Horizontal on mobile, Vertical on desktop) */}
              <div className="relative flex md:flex-col items-center justify-center px-3 md:px-0 md:py-3 shrink-0">
                {/* Mobile left notch */}
                <span
                  aria-hidden="true"
                  className="md:hidden absolute -left-[13px] w-6 h-6 rounded-full bg-[#1a1a1a] border-r-[2.5px] border-[#E11D48] z-20"
                />
                {/* Desktop top notch */}
                <span
                  aria-hidden="true"
                  className="hidden md:block absolute -top-[13px] w-6 h-6 rounded-full bg-[#1a1a1a] border-b-[2.5px] border-[#E11D48] z-20"
                />

                {/* Dashed line */}
                <div className="w-full md:w-0 md:h-full border-t-2 md:border-t-0 md:border-l-2 border-dashed border-[#881337]/25" />

                {/* Mobile right notch */}
                <span
                  aria-hidden="true"
                  className="md:hidden absolute -right-[13px] w-6 h-6 rounded-full bg-[#1a1a1a] border-l-[2.5px] border-[#E11D48] z-20"
                />
                {/* Desktop bottom notch */}
                <span
                  aria-hidden="true"
                  className="hidden md:block absolute -bottom-[13px] w-6 h-6 rounded-full bg-[#1a1a1a] border-t-[2.5px] border-[#E11D48] z-20"
                />
              </div>

              {/* RIGHT / BOTTOM STUB: Story + 2x2 Info + Direct Contact */}
              <div className="relative flex-1 p-4 sm:p-6 flex flex-col justify-between gap-4 text-left bg-[#FFFDF5] rounded-b-none md:rounded-r-[21.5px]">
                <div className="space-y-3.5">
                  <div>
                    <span className="inline-block font-sans text-[10px] font-black uppercase tracking-[0.16em] text-[#E11D48] mb-1">
                      Campus Pass · Details
                    </span>
                    <p className="font-sans text-[13px] sm:text-sm text-[#334155] font-medium leading-relaxed">
                      {business.description || business.tagline}
                    </p>
                  </div>

                  {/* Clean 2x2 Info Grid */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-white border border-[#881337]/15 rounded-xl p-2.5 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center shrink-0">
                        <User size={13} className="stroke-[2.4]" />
                      </div>
                      <div className="min-w-0">
                        <span className="block font-sans text-[9px] font-bold uppercase tracking-wider text-[#64748B]">Founder</span>
                        <span className="block font-sans text-[11.5px] font-bold text-[#0F172A] truncate">{business.founder}</span>
                      </div>
                    </div>

                    <div className="bg-white border border-[#881337]/15 rounded-xl p-2.5 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center shrink-0">
                        <Building2 size={13} className="stroke-[2.4]" />
                      </div>
                      <div className="min-w-0">
                        <span className="block font-sans text-[9px] font-bold uppercase tracking-wider text-[#64748B]">Type</span>
                        <span className="block font-sans text-[11.5px] font-bold text-[#0F172A] truncate">{business.businessType || 'Student Venture'}</span>
                      </div>
                    </div>

                    <div className="bg-white border border-[#881337]/15 rounded-xl p-2.5 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#FEF9C3] text-[#881337] flex items-center justify-center shrink-0">
                        <Tag size={13} className="stroke-[2.4]" />
                      </div>
                      <div className="min-w-0">
                        <span className="block font-sans text-[9px] font-bold uppercase tracking-wider text-[#64748B]">Pricing</span>
                        <span className="block font-sans text-[11.5px] font-extrabold text-[#E11D48] truncate">{business.priceRange || 'Contact'}</span>
                      </div>
                    </div>

                    <div className="bg-white border border-[#881337]/15 rounded-xl p-2.5 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#FFF1F2] text-[#E11D48] flex items-center justify-center shrink-0">
                        <Sparkles size={13} className="stroke-[2.4]" />
                      </div>
                      <div className="min-w-0">
                        <span className="block font-sans text-[9px] font-bold uppercase tracking-wider text-[#64748B]">Campus Hub</span>
                        <span className="block font-sans text-[11.5px] font-bold text-[#0F172A] truncate">Amity Kolkata</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Direct Contact Action Stub (Full IDs & numbers, proper icons) */}
                <div className="pt-3 border-t border-dashed border-[#881337]/20 space-y-2">
                  {/* Top Row: Instagram & Call (Full visible text, zero truncation) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* 1. Instagram */}
                    {business.instagram && (
                      <a
                        href={`https://instagram.com/${business.instagram.replace('@', '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2.5 bg-white hover:bg-[#FFF1F2] text-[#0F172A] rounded-xl px-3 py-2.5 border-2 border-[#881337] shadow-[2px_2px_0px_#881337] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_#881337] transition-all cursor-pointer"
                      >
                        <img src="/icons/instagram.png" alt="Instagram" className="w-8 h-8 rounded-lg object-contain shrink-0" />
                        <div className="min-w-0">
                          <span className="block font-sans text-[9px] font-bold uppercase tracking-wider text-[#64748B]">Instagram</span>
                          <span className="block font-sans text-[12px] font-extrabold text-[#E11D48] whitespace-nowrap">{business.instagram}</span>
                        </div>
                      </a>
                    )}

                    {/* 2. Phone Call */}
                    {business.phone && (
                      <a
                        href={`tel:${business.phone.replace(/[^0-9+]/g, '')}`}
                        className="flex items-center gap-2.5 bg-white hover:bg-[#FEF08A]/40 text-[#0F172A] rounded-xl px-3 py-2.5 border-2 border-[#881337] shadow-[2px_2px_0px_#881337] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_#881337] transition-all cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[#881337] flex items-center justify-center text-[#FEF08A] shrink-0">
                          <Phone size={16} className="stroke-[2.4]" />
                        </div>
                        <div className="min-w-0">
                          <span className="block font-sans text-[9px] font-bold uppercase tracking-wider text-[#64748B]">Call</span>
                          <span className="block font-sans text-[12px] font-extrabold text-[#0F172A] tabular-nums whitespace-nowrap">{business.phone}</span>
                        </div>
                      </a>
                    )}
                  </div>

                  {/* Website / Link + Copy Button */}
                  {business.website && (
                    <div className="flex items-stretch gap-2">
                      <a
                        href={business.website.startsWith('http') ? business.website : `https://${business.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-w-0 flex items-center gap-2.5 bg-white hover:bg-sky-50 text-[#0F172A] rounded-xl px-3 py-2 border-2 border-[#881337] shadow-[2px_2px_0px_#881337] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_#881337] transition-all cursor-pointer"
                      >
                        <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                          <ExternalLink size={14} className="stroke-[2.4]" />
                        </div>
                        <div className="min-w-0">
                          <span className="block font-sans text-[9px] font-bold uppercase tracking-wider text-[#64748B]">Website / Link</span>
                          <span className="block font-sans text-[12px] font-extrabold text-sky-700 truncate">{business.website}</span>
                        </div>
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          const url = business.website.startsWith('http') ? business.website : `https://${business.website}`;
                          await navigator.clipboard?.writeText(url);
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 1800);
                        }}
                        className="px-3 rounded-xl bg-[#FEF08A] hover:bg-[#FDE047] text-[#881337] border-2 border-[#881337] shadow-[2px_2px_0px_#881337] flex items-center justify-center gap-1 text-[11px] font-black uppercase cursor-pointer shrink-0 transition-all"
                        aria-label="Copy website link"
                      >
                        {copiedLink ? <Check size={13} /> : <Copy size={13} />}
                        {copiedLink ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}

                  {/* Bottom Row: Full-Width WhatsApp CTA */}
                  {business.phone && (
                    <a
                      href={`https://wa.me/${business.phone.replace(/[^0-9]/g, '')}?text=Hey!%20Saw%20${encodeURIComponent(business.name)}%20on%20Afterclass%20Dhanda.`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-2.5 bg-[#25D366] hover:bg-[#1ebe5d] text-white rounded-xl px-4 py-2.5 border-2 border-[#881337] shadow-[2px_2px_0px_#881337] hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-[1px_1px_0px_#881337] transition-all cursor-pointer font-sans text-[13px] font-extrabold"
                    >
                      <img src="/icons/whatsapp.png" alt="WhatsApp" className="w-5 h-5 object-contain shrink-0" />
                      <span>Chat on WhatsApp</span>
                      <ArrowRight size={14} className="stroke-[2.8]" />
                    </a>
                  )}
                </div>
              </div>

              {/* Mobile Scalloped Stamp Bottom */}
              <div
                aria-hidden="true"
                className="md:hidden absolute -bottom-[11px] -left-[2.5px] -right-[2.5px] h-[12px] pointer-events-none"
                style={{
                  backgroundRepeat: 'repeat-x',
                  backgroundSize: '20px 12px',
                  backgroundImage:
                    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 12'%3E%3Cpath d='M0 0 H20 V2 C15 2, 15 10, 10 10 C5 10, 5 2, 0 2 Z' fill='%23FFFDF5' stroke='%23E11D48' stroke-width='2.2'/%3E%3Crect x='0' y='0' width='20' height='2.2' fill='%23FFFDF5'/%3E%3C/svg%3E\")"
                }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
