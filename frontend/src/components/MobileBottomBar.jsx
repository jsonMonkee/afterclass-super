'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Calendar, Users, Briefcase, FileText, User, Sparkles, Coins } from 'lucide-react';

export default function MobileBottomBar({ onOpenAi }) {
  const pathname = usePathname();

  const navItems = [
    { href: '/', label: 'Events', icon: Calendar },
    { href: '/clubs', label: 'Clubs', icon: Users },
    { href: '/dhanda', label: 'Dhanda', icon: Coins },
    { href: '/opportunities', label: 'Work', icon: Briefcase, comingSoon: true },
    { href: '/notices', label: 'Notices', icon: FileText },
    { href: '/profile', label: 'Profile', icon: User }
  ];

  return (
    <div className="md:hidden fixed inset-x-0 z-40 flex items-center justify-center px-3 pointer-events-none" style={{ bottom: 'max(12px, env(safe-area-inset-bottom))' }}>
      <div className="flex w-full max-w-[440px] min-w-0 items-center gap-2 pointer-events-auto">
        
        {/* Main Pill Navbar */}
        <div className="bg-[#FFFDF5] border-2 border-black rounded-full px-1 py-1.5 shadow-[3px_3px_0px_#000000] grid min-w-0 flex-1 grid-cols-6 items-center backdrop-blur-md">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex min-w-0 flex-col items-center justify-center px-0 py-1.5 rounded-full transition-all duration-200 select-none ${
                  isActive
                    ? 'bg-[#E11D48] text-white shadow-xs'
                    : 'text-black/75 hover:text-black hover:bg-black/5'
                }`}
              >
                <Icon size={18} className="stroke-[2.2]" />
                <span className="font-arc-mono text-[9px] font-bold tracking-tight uppercase mt-0.5">
                  {item.label}
                </span>

                {item.comingSoon && !isActive && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[#FEF08A] border border-black"></span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Circular Action Button (like the black audio/sparkle circle in the screenshot) */}
        <button
          onClick={onOpenAi}
          aria-label="Open AI Assistant"
          className="w-11 h-11 shrink-0 rounded-full bg-black text-[#FEF08A] flex items-center justify-center border-2 border-black shadow-[3px_3px_0px_#000000] hover:scale-105 active:scale-95 transition-all cursor-pointer group"
        >
          {/* Audio waveforms + Sparkle icon matching reference */}
          <div className="flex items-center gap-0.5 group-hover:scale-110 transition-transform">
            <span className="w-1 h-3.5 bg-[#FFFDF5] rounded-full animate-pulse"></span>
            <span className="w-1 h-5 bg-[#FEF08A] rounded-full"></span>
            <span className="w-1 h-2.5 bg-[#FFFDF5] rounded-full animate-pulse"></span>
            <Sparkles size={11} className="text-[#FEF08A] ml-0.5 fill-[#FEF08A]" />
          </div>
        </button>

      </div>
    </div>
  );
}

