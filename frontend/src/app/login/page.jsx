'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SignIn, useUser } from '@clerk/nextjs';
import { Users, Store, Terminal, ArrowRight, Lock, UserCheck, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { clerkEnabled } from '../../lib/authMode';

function ClerkRoleSignIn() {
  const router = useRouter();
  const { isLoaded, isSignedIn, user } = useUser();
  const roleRoutes = { superadmin: '/admin', club_lead: '/club-portal', dhanda_vendor: '/dhanda/portal' };

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    const role = user?.publicMetadata?.role;
    if (roleRoutes[role]) router.replace(roleRoutes[role]);
  }, [isLoaded, isSignedIn, user, router]);

  if (isLoaded && isSignedIn && !roleRoutes[user?.publicMetadata?.role]) {
    return <p role="alert" className="rounded-xl border-2 border-white bg-black/30 p-4 text-sm font-bold">This account has no Afterclass portal role. Ask a Super Admin to provision your access.</p>;
  }
  return <div className="mx-auto w-full max-w-md rounded-2xl bg-white p-4 text-black shadow-[5px_5px_0_#000]"><p className="mb-4 text-center text-xs font-black uppercase tracking-widest text-[#E11D48]">Portal sign in</p><SignIn withSignUp={false} fallbackRedirectUrl="/login" appearance={{ elements: { card: 'shadow-none', footer: 'hidden' } }} /></div>;
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = searchParams.get('role') || 'superadmin';

  const quickRoles = [
    {
      id: 'superadmin',
      label: 'Super Admin',
      emoji: '👑',
      user: 'superadmin',
      pass: 'wyrcan_superadmin_2026',
      activeClass: 'bg-white text-[#E11D48] border-white shadow-[4px_4px_0px_rgba(0,0,0,0.35)]',
      desc: 'Full platform control, moderation & overrides',
    },
    {
      id: 'club_lead',
      label: 'Club Leader',
      emoji: '🎯',
      user: 'club_turing',
      pass: 'password123',
      activeClass: 'bg-[#2563EB] text-white border-white shadow-[4px_4px_0px_#000]',
      desc: 'Publish events & manage your club profile',
    },
    {
      id: 'dhanda_vendor',
      label: 'Dhanda Owner',
      emoji: '🛍️',
      user: 'vendor_ananya',
      pass: 'password123',
      activeClass: 'bg-[#059669] text-white border-white shadow-[4px_4px_0px_#000]',
      desc: 'Manage your storefront, images & listings',
    },
  ];

  const defaultProfile = quickRoles.find((r) => r.id === initialRole) || quickRoles[0];
  const enableDemoAccounts = process.env.NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS === 'true';

  const [selectedRole, setSelectedRole] = useState(defaultProfile.id);
  const [username, setUsername] = useState(enableDemoAccounts ? defaultProfile.user : '');
  const [password, setPassword] = useState(enableDemoAccounts ? defaultProfile.pass : '');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSelectRole = (role) => {
    setSelectedRole(role.id);
    setUsername(role.user);
    setPassword(role.pass);
    setErrorMsg('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Authentication failed');
        setIsLoading(false);
        return;
      }

      localStorage.setItem('afterclass_auth_user', JSON.stringify(data.user));

      if (data.user.role === 'dhanda_vendor') {
        router.push('/dhanda/portal');
      } else if (data.user.role === 'club_lead') {
        router.push('/club-portal');
      } else {
        router.push('/admin');
      }
    } catch {
      setErrorMsg('Network error. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#FFFDF5]">
      {/* LEFT SECTION: Full-bleed Image */}
      <div className="relative hidden lg:block min-h-screen overflow-hidden border-r-[3px] border-black">
        <img
          src="https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1400&q=85"
          alt="Afterclass Campus"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-[#E11D48]/30" />
        <div className="relative z-10 h-full flex flex-col justify-between p-12 text-white">
          <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-black/70 border border-white/20 w-fit backdrop-blur-md">
            <ShieldCheck size={16} className="text-[#E11D48]" />
            <span className="font-arc-mono text-xs font-bold tracking-wider uppercase">
              Afterclass Control Center
            </span>
          </div>
          <div>
            <h1 className="font-arc-display text-5xl font-black leading-tight tracking-tight">
              Manage Campus.
              <br />
              <span className="text-[#E11D48]">All In One Place.</span>
            </h1>
            <p className="font-arc-mono text-sm text-white/80 mt-4 max-w-md">
              Dedicated access for Super Admins, Club Leaders, and Dhanda Storefront Owners.
            </p>
          </div>
        </div>
      </div>

      {/* RIGHT SECTION: Mobile background image, Desktop solid red */}
      <div className="relative min-h-screen flex items-center justify-center p-6 sm:p-12 bg-[#E11D48] text-white">
        <div
          className="lg:hidden absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url('/images/login-mobile-bg.jpg')" }}
        />
        <div className="lg:hidden absolute inset-0 bg-black/45 backdrop-blur-[1px]" />
        <div className="relative z-10 w-full max-w-md">
          {clerkEnabled ? <ClerkRoleSignIn /> : <>
          <div className="mb-8">
            <span className="font-arc-mono text-[11px] font-black uppercase tracking-widest text-white/80">
              Portal Authentication
            </span>
            <h2 className="font-arc-display text-4xl font-black text-white mt-1">Sign In</h2>
            <p className="font-arc-mono text-xs text-white/80 mt-1.5">
              Sign in with your credentials.
            </p>
          </div>

          {/* Predefined Profiles */}
          {enableDemoAccounts && <div className="grid grid-cols-3 gap-2.5 mb-6">
            {quickRoles.map((role) => {
              const active = selectedRole === role.id;
              return (
                <button
                  type="button"
                  key={role.id}
                  onClick={() => handleSelectRole(role)}
                  className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    active
                      ? role.activeClass
                      : 'bg-white/10 text-white border-white/40 hover:bg-white/20'
                  }`}
                >
                  <div className="text-xl mb-1">{role.emoji}</div>
                  <div className="font-arc-display text-xs font-black leading-tight">{role.label}</div>
                </button>
              );
            })}
          </div>}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="font-arc-mono text-xs font-black uppercase text-white flex items-center gap-1.5 mb-1.5">
                <UserCheck size={14} /> Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border-2 border-white/70 bg-white/15 text-white placeholder-white/60 font-arc-mono text-sm focus:outline-none focus:border-white focus:bg-white/20"
              />
            </div>

            <div>
              <label className="font-arc-mono text-xs font-black uppercase text-white flex items-center gap-1.5 mb-1.5">
                <Lock size={14} /> Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border-2 border-white/70 bg-white/15 text-white placeholder-white/60 font-arc-mono text-sm focus:outline-none focus:border-white focus:bg-white/20"
              />
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl border-2 border-white bg-black/30 text-white font-arc-mono text-xs font-bold">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 rounded-2xl border-2 border-white bg-white text-[#E11D48] font-arc-display font-black text-base shadow-[4px_4px_0px_#000] hover:bg-black hover:text-white hover:border-black transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isLoading ? 'Signing in...' : 'Enter Portal'}
              <ArrowRight size={18} />
            </button>
          </form>
          </>}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#E11D48] flex items-center justify-center font-arc-mono text-white text-sm font-bold">
          Loading Login...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
