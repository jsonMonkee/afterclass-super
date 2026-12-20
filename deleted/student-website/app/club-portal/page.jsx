'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { uploadImage } from '../../lib/uploadImage';
import {
  Calendar,
  Clock,
  User,
  Users,
  Plus,
  Trash2,
  LogOut,
  CheckCircle2,
  Link2,
  Image as ImageIcon,
  Sparkles,
  Sun,
  Moon,
  Edit3,
  Save,
  Phone,
  Image,
  MessageCircle,
  X,
} from 'lucide-react';
import MainEventCard from '../../components/MainEventCard';
import PhoneClubCard from '../../components/PhoneClubCard';
import { useApiFetch, usePortalSignOut } from '../../components/AppProviders';

const COLOR_SWATCHES = [
  { name: 'Crimson Red', hex: '#E11D48' },
  { name: 'Hot Pink', hex: '#EC4899' },
  { name: 'Electric Blue', hex: '#2563EB' },
  { name: 'Neon Purple', hex: '#7E22CE' },
  { name: 'Amber Orange', hex: '#EA580C' },
  { name: 'Emerald Green', hex: '#059669' },
];

const CLUB_TAGS = ['Tech', 'Food', 'Music', 'Theatre', 'Startup', 'Media', 'Sports', 'Arts'];

export default function ClubLeaderPortal() {
  const router = useRouter();
  const apiFetch = useApiFetch();
  const handleLogout = usePortalSignOut();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('events');
  const [darkMode, setDarkMode] = useState(false);
  const [toast, setToast] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackCategory, setFeedbackCategory] = useState('bug');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(true);

  // Events state
  const [events, setEvents] = useState([]);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: '',
    clubName: '',
    department: '',
    batch: '',
    phone: '',
  });
  const [editingEventId, setEditingEventId] = useState(null);
  const [submittingEvent, setSubmittingEvent] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [timeTarget, setTimeTarget] = useState('start');
  const [eventForm, setEventForm] = useState({
    title: '',
    description: '',
    organizer: '',
    date: 'Sat, Nov 28, 2026',
    time: '4:00 PM - 8:00 PM',
    location: 'Main Auditorium, Block A',
    redirectUrl: '',
    image: '',
    imageAspect: '16:9',
    accentColor: '#E11D48',
    badge: 'CAMPUS EVENT',
  });

  const handleEventImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const uploadedUrl = await uploadImage(file, 'event', { apiFetch });
      setEventForm((prev) => ({ ...prev, image: uploadedUrl }));
      showToast('Event image uploaded!');
    } catch (error) {
      showToast(error.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  // Club state
  const [clubForm, setClubForm] = useState({
    id: 'fashion-club',
    name: 'Amity Fashion Club',
    tagline: 'Style, runway & creative design',
    description: 'Amity University Kolkata premier fashion & styling collective.',
    category: 'Arts',
    openRoles: 'Frontend Lead, AI/ML Coordinator',
    recruitmentStatus: 'OPEN',
    instagram: '',
    whatsapp: '',
    avatar: '⚡',
    image: '',
    accentColor: '#E11D48',
  });
  const [savingClub, setSavingClub] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await apiFetch('/api/auth/session', { cache: 'no-store' });
        const session = await res.json();
        if (!session.authenticated || !['club_lead', 'superadmin'].includes(session.user?.role)) {
          router.push('/login?role=club_lead');
          return;
        }
        if (cancelled) return;
        setUser(session.user);
        setEventForm((prev) => ({
          ...prev,
          organizer: session.user.clubId === 'turing-club' ? 'Amity Fashion Club' : (session.user.clubId || session.user.username || 'Amity Fashion Club'),
        }));

        const [evtRes, clubsRes] = await Promise.all([
          apiFetch('/api/v1/events/mine', { cache: 'no-store' }),
          apiFetch('/api/v1/clubs', { cache: 'no-store' }),
        ]);
        if (evtRes.ok) {
          const evtData = await evtRes.json();
          if (!cancelled) setEvents(evtData.data || []);
        }
        if (clubsRes.ok && session.user.clubId) {
          const clubData = await clubsRes.json();
          const club = (clubData.data || []).find((item) => item.id === session.user.clubId);
          if (!cancelled && club) {
            setClubForm((prev) => ({
              ...prev,
              id: club.id,
              name: club.name || '',
              tagline: club.tagline || '',
              description: club.description || '',
              category: club.category || '',
              openRoles: club.openRoles || '',
              recruitmentStatus: club.recruitmentStatus || 'OPEN',
              avatar: club.avatar || '⚡',
              image: club.image || '',
              accentColor: club.accentColor || '#E11D48',
            }));
          }
        }
        setLoading(false);
      } catch {
        if (!cancelled) setLoading(false);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [router, apiFetch]);

  const handleEventSubmit = async (e) => {
    e.preventDefault();
    setSubmittingEvent(true);
    try {
      const url = editingEventId ? `/api/v1/events/${editingEventId}` : '/api/v1/events';
      const method = editingEventId ? 'PATCH' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventForm),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save event');
      if (editingEventId) {
        setEvents((prev) => prev.map((ev) => (ev.id === editingEventId ? data.data : ev)));
        setEditingEventId(null);
        showToast('Event updated!');
      } else {
        setEvents((prev) => [data.data, ...prev]);
        showToast('Event submitted! Waiting for Super Admin approval.');
      }
      setEventForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        redirectUrl: '',
      }));
    } catch (err) {
      showToast(err.message || 'Could not save event');
    } finally {
      setSubmittingEvent(false);
    }
  };

  const handleDeleteEvent = async (eventId) => {
    try {
      const res = await apiFetch(`/api/v1/events/${eventId}`, { method: 'DELETE' });
      if (res.ok) {
        setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
        showToast('Event deleted.');
      }
    } catch {
      showToast('Failed to delete event.');
    }
  };

  const handleClubSave = async (e) => {
    e.preventDefault();
    setSavingClub(true);
    try {
      const res = await apiFetch('/api/v1/clubs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clubId: user?.clubId || clubForm.id,
          name: clubForm.name,
          tagline: clubForm.tagline,
          description: clubForm.description,
          category: clubForm.category,
          openRoles: clubForm.openRoles,
          recruitmentStatus: clubForm.recruitmentStatus,
          accentColor: clubForm.accentColor,
          avatar: clubForm.avatar,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Saved locally (configure Supabase for remote sync)');
      }
      showToast('Club profile updated!');
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingClub(false);
    }
  };

  const submitFeedback = async (event) => {
    event.preventDefault();
    try {
      const response = await apiFetch('/api/v1/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ category: feedbackCategory, message: feedbackMessage, pageUrl: window.location.pathname }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || 'Could not send feedback.');
      setFeedbackMessage(''); setShowFeedback(false); showToast('Feedback sent to the pilot team.');
    } catch (error) { showToast(error.message); }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFDF5] flex items-center justify-center font-sans text-sm font-bold">
        Loading Club Leader Portal...
      </div>
    );
  }

  const pageBg = darkMode ? 'bg-[#0B0D13] text-slate-100' : 'bg-[#FFFDF5] text-black';
  const sidebarBg = darkMode ? 'bg-[#12151E] border-slate-800/80' : 'bg-white border-black';
  const cardBg = darkMode ? 'bg-[#12151E] border-0 text-slate-100 shadow-2xl' : 'bg-white border-[2.5px] border-black text-black shadow-[6px_6px_0px_#000]';

  return (
    <div
      className={`h-screen font-sans flex flex-col overflow-hidden transition-colors ${pageBg}`}
      style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
    >
      {/* Top Red Bar */}
      <header className="sticky top-0 z-30 bg-[#E11D48] text-white px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="font-arc-display text-xl sm:text-2xl font-black tracking-tight">afterclass</span>
          <span className="px-2 py-0.5 rounded bg-white/20 border border-white/30 text-white text-[10px] font-black uppercase">
            CLUBS
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowFeedback(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-white/50 bg-black/20 px-3 py-2 text-xs font-black text-white"><MessageCircle size={15} /> Report issue</button>
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-xl bg-black/25 hover:bg-black/40 text-white cursor-pointer"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="lg:hidden px-3 py-1.5 rounded-xl border-2 border-black bg-white text-[#E11D48] shadow-[2px_2px_0_0_#000] hover:bg-neutral-100 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <LogOut size={13} /> Logout
          </button>
        </div>
        <div className="arc-scallop-red-bottom pointer-events-none" />
        <div className="arc-scallop-red-bottom pointer-events-none" />
      </header>

      {/* Mobile Pill Bottom Navigation (< lg) */}
      <nav className={`lg:hidden fixed bottom-3 left-5 right-5 max-w-sm mx-auto z-40 rounded-full border-2 border-black shadow-[3px_3px_0px_#000] px-2 py-1.5 flex items-center justify-around gap-1 ${darkMode ? 'bg-[#12151E] text-white' : 'bg-white text-black'}`}>
        {[
          { id: 'events', label: 'Push', icon: Calendar },
          { id: 'clubs', label: 'Club', icon: Users },
          { id: 'history', label: 'Events', icon: Clock },
          { id: 'profile', label: 'Profile', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 px-2.5 rounded-full text-[10px] leading-none font-black flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${
                active
                  ? 'bg-[#E11D48] text-white shadow-[1.5px_1.5px_0px_#000]'
                  : darkMode
                  ? 'text-slate-300 hover:bg-white/10'
                  : 'text-black/70 hover:bg-black/5'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Desktop Left Sidebar (lg+) */}
        <aside className={`hidden lg:flex w-64 shrink-0 h-full overflow-y-auto border-r-[2.5px] flex-col justify-between ${sidebarBg}`}>
          <div>
            <nav className="p-4 space-y-2">
            <button
              onClick={() => setActiveTab('events')}
              className={`w-full px-4 py-3 rounded-2xl border-2 font-arc-display font-black text-sm flex items-center gap-2.5 cursor-pointer transition-all ${activeTab === 'events'
                  ? 'bg-[#E11D48] text-white border-black shadow-[3px_3px_0px_#000]'
                  : darkMode
                    ? 'bg-white/5 text-white border-slate-800 hover:bg-white/10'
                    : 'bg-white text-black border-black hover:bg-black/5'
                }`}
            >
              <Calendar size={16} /> Push Event
            </button>
            <button
              onClick={() => setActiveTab('clubs')}
              className={`w-full px-4 py-3 rounded-2xl border-2 font-arc-display font-black text-sm flex items-center gap-2.5 cursor-pointer transition-all ${activeTab === 'clubs'
                  ? 'bg-[#E11D48] text-white border-black shadow-[3px_3px_0px_#000]'
                  : darkMode
                    ? 'bg-white/5 text-white border-slate-800 hover:bg-white/10'
                    : 'bg-white text-black border-black hover:bg-black/5'
                }`}
            >
              <Users size={16} /> Manage My Club
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`w-full px-4 py-3 rounded-2xl border-2 font-arc-display font-black text-sm flex items-center gap-2.5 cursor-pointer transition-all ${activeTab === 'history'
                  ? 'bg-[#E11D48] text-white border-black shadow-[3px_3px_0px_#000]'
                  : darkMode
                    ? 'bg-white/5 text-white border-slate-800 hover:bg-white/10'
                    : 'bg-white text-black border-black hover:bg-black/5'
                }`}
            >
              <Clock size={16} /> Events
            </button>
            <button
              onClick={() => setActiveTab('profile')}
              className={`w-full px-4 py-3 rounded-2xl border-2 font-arc-display font-black text-sm flex items-center gap-2.5 cursor-pointer transition-all ${activeTab === 'profile'
                  ? 'bg-[#E11D48] text-white border-black shadow-[3px_3px_0px_#000]'
                  : darkMode
                    ? 'bg-white/5 text-white border-slate-800 hover:bg-white/10'
                    : 'bg-white text-black border-black hover:bg-black/5'
                }`}
            >
              <User size={16} /> Afterclass Profile
            </button>
          </nav>
        </div>

        <div className={`p-4 border-t ${darkMode ? 'border-slate-800' : 'border-black/10'} space-y-2`}>
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            className={`w-full px-3 py-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${darkMode
                ? 'border-slate-800 bg-white/5 text-white hover:bg-white/10'
                : 'border-black bg-[#FFFDF5] text-black hover:bg-black/5'
              }`}
          >
            {darkMode ? <Sun size={14} /> : <Moon size={14} />}
            {darkMode ? 'Light Theme' : 'Dark Theme'}
          </button>
          {user?.role === 'superadmin' && (
            <Link
              href="/admin"
              className="w-full px-3 py-2.5 rounded-xl border-2 border-black bg-[#FFF1F2] text-[#E11D48] text-xs font-black hover:bg-[#E11D48] hover:text-white transition-colors block text-center"
            >
              Back to Super Admin
            </Link>
          )}
          <button
            onClick={handleLogout}
            className="w-full px-3 py-2.5 rounded-xl border-2 border-black bg-[#E11D48] text-white shadow-[2px_2px_0_0_#000] hover:bg-[#881337] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </aside>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-black text-white px-4 py-3 rounded-2xl border-2 border-[#E11D48] shadow-[4px_4px_0px_#E11D48] font-sans text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-400" />
          {toast}
        </div>
      )}

      <main className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 pt-6 pb-28 lg:pb-16">
        {showOnboarding && <div className="mb-5 flex flex-col gap-3 rounded-2xl border-2 border-black bg-white p-4 shadow-[3px_3px_0_#000] sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-black uppercase tracking-wider text-[#E11D48]">Club Leader quick start</p><p className="mt-1 text-sm font-bold">1. Complete your club card → 2. Submit your first event → 3. Track Super Admin approval.</p></div><button type="button" onClick={() => setShowOnboarding(false)} className="self-start rounded-lg border border-black px-2 py-1 text-xs font-bold sm:self-auto">Dismiss</button></div>}

        {activeTab === 'events' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Google-Form-Style Event Submission */}
            <form
              onSubmit={handleEventSubmit}
              className={`lg:col-span-7 ${cardBg} rounded-3xl p-4 sm:p-8 space-y-3.5 sm:space-y-5`}
            >
              <div className="border-b-2 border-black/10 pb-3 sm:pb-4">
                <h2 className="font-arc-display text-xl sm:text-2xl font-black">Publish Campus Event</h2>
                <p className="font-sans text-xs opacity-70 mt-0.5 sm:mt-1">
                  Fill out the event form below. Changes reflect live on the card preview and publish directly to the main page.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="font-sans text-xs font-black uppercase block mb-1.5">Event Title *</label>
                  <input
                    required
                    value={eventForm.title}
                    onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                    placeholder="e.g. Amity Tech Sprint 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                  />
                </div>
                <div>
                  <label className="font-sans text-xs font-black uppercase block mb-1.5">Who is Posting (Organizer) *</label>
                  <input
                    required
                    value={eventForm.organizer}
                    onChange={(e) => setEventForm({ ...eventForm, organizer: e.target.value })}
                    placeholder="e.g. Fashion Club"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                  />
                </div>
              </div>

              <div>
                <label className="font-sans text-xs font-black uppercase block mb-1.5">Description</label>
                <textarea
                  rows={3}
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  placeholder="What is this event about? Mention prizes, speakers, or entry rules."
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="font-sans text-xs font-black uppercase block mb-1.5">Date *</label>
                  <input
                    type="date"
                    required
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const d = new Date(e.target.value + 'T00:00:00');
                      const formatted = d.toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      });
                      setEventForm({ ...eventForm, date: formatted });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm bg-white text-black"
                  />
                  <span className="text-[11px] opacity-60 mt-1 block">{eventForm.date}</span>
                </div>
                <div className="relative">
                  <label className="font-sans text-xs font-black uppercase block mb-1.5">Time *</label>
                  <button
                    type="button"
                    onClick={() => setShowTimePicker((prev) => !prev)}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black bg-white text-black font-sans text-sm font-bold flex items-center justify-between cursor-pointer hover:bg-neutral-50"
                  >
                    <span>{eventForm.time || '4:00 PM'}</span>
                    <Clock size={15} className="text-[#E11D48]" />
                  </button>

                  {showTimePicker && (() => {
                    const [rawStart = '4:00 PM', rawEnd = '8:00 PM'] = (eventForm.time || '4:00 PM - 8:00 PM').split(' - ');
                    const activeStr = timeTarget === 'start' ? rawStart.trim() : rawEnd.trim();
                    const currentParts = activeStr.split(/[: ]/);
                    const setTimePart = (hr, min, mer) => {
                      const nextVal = `${hr}:${min} ${mer}`;
                      const nextStart = timeTarget === 'start' ? nextVal : rawStart.trim();
                      const nextEnd = timeTarget === 'end' ? nextVal : rawEnd.trim();
                      setEventForm({ ...eventForm, time: `${nextStart} - ${nextEnd}` });
                    };
                    return (
                    <div className="absolute left-0 right-0 sm:w-72 z-30 mt-2 p-3 rounded-2xl border-2 border-black bg-white text-black shadow-[6px_6px_0px_#000]">
                      <div className="grid grid-cols-2 gap-1.5 mb-2.5">
                        {[
                          { id: 'start', label: `Start: ${rawStart.trim()}` },
                          { id: 'end', label: `End: ${rawEnd.trim()}` },
                        ].map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setTimeTarget(t.id)}
                            className={`py-1.5 px-2 rounded-xl border text-[11px] font-black cursor-pointer truncate ${
                              timeTarget === t.id
                                ? 'bg-[#E11D48] text-white border-black'
                                : 'bg-neutral-100 text-black border-black/20'
                            }`}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-2 h-36">
                        <div className="overflow-y-auto snap-y space-y-1 pr-1 text-center">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((hr) => {
                            const active = Number(currentParts[0]) === hr;
                            return (
                              <button
                                key={hr}
                                type="button"
                                onClick={() => setTimePart(hr, currentParts[1] || '00', currentParts[2] || 'PM')}
                                className={`w-full py-1.5 rounded-lg text-xs font-black snap-center cursor-pointer ${
                                  active ? 'bg-[#E11D48] text-white' : 'hover:bg-neutral-100'
                                }`}
                              >
                                {hr}
                              </button>
                            );
                          })}
                        </div>
                        <div className="overflow-y-auto snap-y space-y-1 px-1 text-center border-x border-black/10">
                          {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map((min) => {
                            const active = (currentParts[1] || '00') === min;
                            return (
                              <button
                                key={min}
                                type="button"
                                onClick={() => setTimePart(currentParts[0] || '4', min, currentParts[2] || 'PM')}
                                className={`w-full py-1.5 rounded-lg text-xs font-black snap-center cursor-pointer ${
                                  active ? 'bg-[#E11D48] text-white' : 'hover:bg-neutral-100'
                                }`}
                              >
                                {min}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex flex-col justify-center gap-1.5 text-center pl-1">
                          {['AM', 'PM'].map((mer) => {
                            const active = (currentParts[2] || 'PM') === mer;
                            return (
                              <button
                                key={mer}
                                type="button"
                                onClick={() => setTimePart(currentParts[0] || '4', currentParts[1] || '00', mer)}
                                className={`w-full py-2 rounded-lg text-xs font-black cursor-pointer ${
                                  active ? 'bg-black text-white' : 'bg-neutral-100 hover:bg-neutral-200'
                                }`}
                              >
                                {mer}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowTimePicker(false)}
                        className="mt-2.5 w-full py-1.5 rounded-xl bg-black text-white text-xs font-black cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                    );
                  })()}
                </div>
                <div>
                  <label className="font-sans text-xs font-black uppercase block mb-1.5">Location *</label>
                  <input
                    required
                    value={eventForm.location}
                    onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                    placeholder="Block A Auditorium"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-sans text-xs font-black uppercase flex items-center gap-1.5 mb-1.5">
                    <Link2 size={14} /> WhatsApp / Redirect Link
                  </label>
                  <input
                    type="url"
                    value={eventForm.redirectUrl}
                    onChange={(e) => setEventForm({ ...eventForm, redirectUrl: e.target.value })}
                    placeholder="https://chat.whatsapp.com/..."
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-sans text-xs font-black uppercase flex items-center gap-1.5">
                      <ImageIcon size={14} /> Upload Event Poster
                    </label>
                    <div className="flex items-center gap-1">
                      {['4:5', '16:9'].map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => setEventForm({ ...eventForm, imageAspect: ratio })}
                          className={`px-2 py-0.5 rounded-lg border text-[11px] font-black cursor-pointer ${
                            eventForm.imageAspect === ratio
                              ? 'bg-[#E11D48] text-white border-black'
                              : 'bg-white text-black border-black/30'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="w-full p-3.5 rounded-xl border-2 border-dashed border-black/40 hover:border-[#E11D48] flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors text-center">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleEventImageUpload}
                      className="hidden"
                    />
                    <span className="text-xs font-black">
                      {uploadingImage ? 'Uploading...' : eventForm.image ? 'Change Image' : 'Click to Upload Image (4:5 or 16:9)'}
                    </span>
                    <span className="text-[11px] opacity-60">PNG, JPG, or WebP</span>
                  </label>
                  {eventForm.image && (
                    <div
                      className={`mt-2 w-full max-w-[200px] rounded-xl overflow-hidden border-2 border-black ${
                        eventForm.imageAspect === '4:5' ? 'aspect-[4/5]' : 'aspect-video'
                      }`}
                    >
                      <img src={eventForm.image} alt="Event poster preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingEvent}
                className="w-full py-3.5 rounded-2xl border-[2.5px] border-black bg-[#E11D48] text-white font-arc-display font-black text-base shadow-[4px_4px_0px_#000] hover:translate-y-[-2px] active:translate-y-0 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Plus size={18} />
                {submittingEvent ? 'Submitting...' : 'Submit Event for Review'}
              </button>
            </form>

            {/* Right: Live Event Card Preview + Published List */}
            <div className="lg:col-span-5 space-y-6">
              <div className={`${cardBg} rounded-3xl p-4 sm:p-6`}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="font-sans text-xs font-black uppercase opacity-70 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-[#E11D48]" /> Live Event Card Preview
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {COLOR_SWATCHES.map((swatch) => (
                      <button
                        type="button"
                        key={swatch.hex}
                        title={swatch.name}
                        aria-label={`Select ${swatch.name} accent`}
                        onClick={() => setEventForm({ ...eventForm, accentColor: swatch.hex })}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                          eventForm.accentColor === swatch.hex
                            ? 'scale-110 border-black ring-2 ring-black/20'
                            : 'border-black/30 hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>
                </div>
                <MainEventCard
                  event={{
                    id: 'preview',
                    title: eventForm.title || 'Your Event Title Here',
                    description: eventForm.description,
                    organizer: eventForm.organizer || 'Campus Club',
                    date: eventForm.date,
                    time: eventForm.time,
                    location: eventForm.location,
                    redirectUrl: eventForm.redirectUrl,
                    image: eventForm.image,
                    badge: eventForm.badge,
                    accentColor: eventForm.accentColor,
                  }}
                />
              </div>

              {/* Submitted Events */}
              <div className={`${cardBg} rounded-3xl p-5 sm:p-6`}>
                <h3 className="font-arc-display text-lg font-black mb-3">My Event Submissions ({events.length})</h3>
                {events.length === 0 ? (
                  <p className="font-sans text-xs opacity-70">No event submissions yet. Submit an event for review.</p>
        ) : (
                  <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-2xl border-2 border-black flex items-center justify-between gap-3 bg-[#FFFDF5]"
                      >
                        <div className="min-w-0">
                          <p className="font-arc-display font-black text-sm truncate">{ev.title}</p>
                          <p className="font-sans text-[11px] opacity-70 truncate">
                            {ev.date} • {ev.location}
                          </p>
                          <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${ev.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : ev.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'}`}>
                            {ev.status === 'approved' ? 'Live' : ev.status === 'rejected' ? 'Rejected' : 'Pending'}
                          </span>
                          {ev.status === 'rejected' && ev.rejectionReason && <p className="text-[11px] text-red-700 mt-1">Feedback: {ev.rejectionReason}</p>}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEventId(ev.id);
                              setEventForm({
                                title: ev.title || '',
                                description: ev.description || '',
                                organizer: ev.organizer || '',
                                date: ev.date || '',
                                time: ev.time || '',
                                location: ev.location || '',
                                redirectUrl: ev.redirectUrl || '',
                                image: ev.image || '',
                                accentColor: ev.accentColor || '#E11D48',
                                badge: ev.badge || 'CAMPUS EVENT',
                              });
                            }}
                            className="px-2.5 py-1.5 rounded-xl border-2 border-black bg-white text-black hover:bg-black hover:text-white text-xs font-bold cursor-pointer transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteEvent(ev.id)}
                            className="p-2 rounded-xl border-2 border-black bg-white text-black hover:bg-[#E11D48] hover:text-white cursor-pointer transition-colors"
                            title="Delete Event"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'clubs' && (
          /* Tab 2: Manage My Club */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleClubSave}
              className={`lg:col-span-7 ${cardBg} rounded-3xl p-5 sm:p-8 space-y-5`}
            >
              <div className="border-b-2 border-black/10 pb-4">
                <h2 className="font-arc-display text-2xl font-black">Edit Club Profile</h2>
                <p className="font-sans text-xs opacity-70 mt-1">
                  Update your club details, category tags, open roles, and social links.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-sans text-xs font-black uppercase block mb-1.5">Club Name</label>
                  <input
                    value={clubForm.name}
                    onChange={(e) => setClubForm({ ...clubForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm"
                  />
                </div>
                <div>
                  <label className="font-sans text-xs font-black uppercase block mb-1.5">Tagline</label>
                  <input
                    value={clubForm.tagline}
                    onChange={(e) => setClubForm({ ...clubForm, tagline: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="font-sans text-xs font-black uppercase block mb-2">Card Accent Color</label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      type="button"
                      key={swatch.hex}
                      onClick={() => setClubForm({ ...clubForm, accentColor: swatch.hex })}
                      className={`px-3 py-1.5 rounded-xl border-2 border-black font-sans text-xs font-bold flex items-center gap-2 cursor-pointer transition-transform ${
                        clubForm.accentColor === swatch.hex
                          ? 'scale-105 shadow-[3px_3px_0px_#000] bg-black text-white border-black'
                          : darkMode
                          ? 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-800'
                          : 'bg-white text-black border-black hover:bg-neutral-100'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full border border-black/30" style={{ backgroundColor: swatch.hex }} />
                      {swatch.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-sans text-xs font-black uppercase block mb-2">Category Tag</label>
                <div className="flex flex-wrap gap-2">
                  {CLUB_TAGS.map((tag) => {
                    const emojiMap = {
                      Tech: '💻',
                      Cultural: '🎭',
                      Sports: '⚽',
                      Arts: '🎨',
                      Music: '🎵',
                      Gaming: '🎮',
                      Social: '🤝',
                      Academic: '📚',
                      Literature: '✍️',
                      Photography: '📸',
                      Dance: '💃',
                      Entrepreneurship: '🚀',
                    };
                    const emoji = emojiMap[tag] || '🏷️';
                    const isSelected = clubForm.category === tag;
                    return (
                      <button
                        type="button"
                        key={tag}
                        onClick={() => setClubForm({ ...clubForm, category: tag })}
                        className={`px-3 py-1.5 rounded-xl border-2 font-sans text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-colors ${
                          isSelected
                            ? 'bg-[#E11D48] text-white border-black shadow-[2px_2px_0px_#000]'
                            : darkMode
                            ? 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-800'
                            : 'bg-white text-black border-black hover:bg-black/5'
                        }`}
                      >
                        <span>{emoji}</span>
                        <span>{tag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="font-sans text-xs font-black uppercase block mb-1.5">Club Description</label>
                <textarea
                  rows={3}
                  value={clubForm.description}
                  onChange={(e) => setClubForm({ ...clubForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-sans text-xs font-black uppercase block mb-1.5">Instagram URL</label>
                  <input
                    value={clubForm.instagram}
                    onChange={(e) => setClubForm({ ...clubForm, instagram: e.target.value })}
                    placeholder="https://instagram.com/..."
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm"
                  />
                </div>
                <div>
                  <label className="font-sans text-xs font-black uppercase block mb-1.5">WhatsApp Group Link</label>
                  <input
                    value={clubForm.whatsapp}
                    onChange={(e) => setClubForm({ ...clubForm, whatsapp: e.target.value })}
                    placeholder="https://chat.whatsapp.com/..."
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-black font-sans text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingClub}
                className="w-full py-3.5 rounded-2xl border-[2.5px] border-black bg-[#E11D48] text-white font-arc-display font-black text-base shadow-[4px_4px_0px_#000] hover:translate-y-[-2px] active:translate-y-0 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {savingClub ? 'Saving...' : 'Save Club Changes'}
              </button>
            </form>

            <div className={`lg:col-span-5 ${cardBg} rounded-3xl p-5 sm:p-6`}>
              <h3 className="font-sans text-xs font-black uppercase opacity-70 mb-4 flex items-center gap-1.5">
                <Sparkles size={14} className="text-[#E11D48]" /> Live Club Card Preview
              </h3>
              <PhoneClubCard
                club={{
                  id: clubForm.id || 'fashion-club',
                  name: clubForm.name || 'Fashion Club',
                  tagline: clubForm.tagline,
                  description: clubForm.description,
                  category: clubForm.category || 'Fashion',
                  avatar: clubForm.avatar || '✨',
                  openRoles: clubForm.openRoles,
                  recruitmentStatus: clubForm.recruitmentStatus || 'OPEN',
                  membersCount: 120,
                  instagram: clubForm.instagram,
                  whatsapp: clubForm.whatsapp,
                  accentColor: clubForm.accentColor,
                }}
              />
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="max-w-3xl mx-auto">
            <div className={`${cardBg} rounded-3xl p-5 sm:p-8 space-y-4`}>
              <div className="border-b-2 border-black/10 pb-4">
                <h2 className="font-arc-display text-2xl font-black">Posted Events History</h2>
                <p className="font-sans text-xs opacity-70 mt-1">
                  Events published by your club.
                </p>
              </div>
              {events.length === 0 ? (
                <p className="font-sans text-sm opacity-60 py-6 text-center">No events posted yet.</p>
        ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {events.map((ev) => (
                    <div key={ev.id}>
                    <div className="p-4 rounded-2xl border-2 border-black/15 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-arc-display font-black text-base truncate">{ev.title}</p>
                        <p className="font-sans text-xs opacity-70 truncate">{ev.date} · {ev.location}</p>
                      </div>
                      <span className={`px-2.5 py-1 rounded-full font-sans text-[11px] font-black shrink-0 ${ev.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : ev.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'}`}>
                        {ev.status === 'approved' ? 'Live' : ev.status === 'rejected' ? 'Rejected' : 'Pending'}
                      </span>
                    </div>
                    {ev.status === 'rejected' && ev.rejectionReason && <p className="mt-2 text-xs font-bold text-red-700">Feedback: {ev.rejectionReason}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="max-w-4xl mx-auto">
            <div className={`${cardBg} rounded-3xl border-[2.5px] border-black shadow-[6px_6px_0px_#000] p-6 sm:p-8 space-y-6`}>
              {/* Clean Text-Only Neo-Brutalist Header (No circular logo) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-black/15 pb-5">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#E11D48] text-white text-[11px] font-black uppercase tracking-wider mb-2">
                    {user?.role === 'superadmin' ? 'Super Admin' : 'Club Leader'}
                  </span>
                  <h2 className="font-arc-display text-2xl sm:text-3xl font-black tracking-tight">
                    Afterclass Profile
                  </h2>
                  <p className="text-xs opacity-70 mt-1">
                    Your official campus identity and club management details.
                  </p>
                </div>

                {!isEditingProfile ? (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileForm({
                        name: user?.name || 'Joydeep Das',
                        instagram: user?.instagram || '@fashionclub.amity',
                        phone: user?.phone || '+91 98300 45120',
                        email: user?.email || 'joydeep@amity.edu',
                        clubName: user?.clubName || 'Amity Fashion Club',
                        batch: user?.batch || '2023–2027',
                        department: user?.department || 'B.Tech CSE',
                        managingClub: user?.managingClub || 'Amity Fashion Club',
                      });
                      setIsEditingProfile(true);
                    }}
                    className="px-4 py-2.5 rounded-xl border-2 border-black bg-[#E11D48] text-white font-arc-display font-black text-sm shadow-[3px_3px_0px_#000] hover:translate-y-[-1px] transition-all cursor-pointer flex items-center gap-2 self-start sm:self-auto"
                  >
                    <Edit3 size={14} /> Edit Profile
                  </button>
                ) : (
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="px-4 py-2 rounded-xl border-2 border-black bg-white text-black font-arc-display font-black text-sm cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const updatedUser = { ...user, ...profileForm };
                        setUser(updatedUser);
                        try {
                          localStorage.setItem('afterclass_auth_user', JSON.stringify(updatedUser));
                        } catch {}
                        setIsEditingProfile(false);
                        showToast('Profile updated');
                      }}
                      className="px-4 py-2 rounded-xl border-2 border-black bg-[#E11D48] text-white font-arc-display font-black text-sm shadow-[3px_3px_0px_#000] cursor-pointer flex items-center gap-1.5"
                    >
                      <Save size={14} /> Save
                    </button>
                  </div>
                )}
              </div>

              {/* Text-Only Neo-Brutalist 2-Column Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: 'name', label: 'Name', value: user?.name || 'Joydeep Das', placeholder: 'Full name' },
                  { key: 'instagram', label: 'Instagram ID', value: user?.instagram || '@fashionclub.amity', placeholder: '@username' },
                  { key: 'phone', label: 'Phone Number', value: user?.phone || '+91 98300 45120', placeholder: '+91 ...' },
                  { key: 'email', label: 'Email', value: user?.email || 'joydeep@amity.edu', placeholder: 'email@amity.edu' },
                  { key: 'clubName', label: 'Club They Belong To', value: user?.clubName || 'Amity Fashion Club', placeholder: 'Club name' },
                  { key: 'batch', label: 'Batch They Belong To', value: user?.batch || '2023–2027', placeholder: '2023–2027' },
                  { key: 'department', label: 'Department', value: user?.department || 'B.Tech CSE', placeholder: 'e.g. B.Tech CSE' },
                  { key: 'managingClub', label: 'Club They Are Managing', value: user?.managingClub || user?.clubName || 'Amity Fashion Club', placeholder: 'Managing club' },
                ].map((field) => (
                  <div
                    key={field.key}
                    className={`p-4 rounded-2xl border-2 border-black shadow-[3px_3px_0px_#000] ${
                      darkMode ? 'bg-[#0B0D13] text-slate-100' : 'bg-[#FFFDF5] text-black'
                    }`}
                  >
                    <label className="block text-[11px] font-black uppercase tracking-wider opacity-60 mb-1.5">
                      {field.label}
                    </label>
                    {isEditingProfile ? (
                      <input
                        type="text"
                        value={profileForm[field.key] ?? ''}
                        onChange={(e) => setProfileForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        placeholder={field.placeholder}
                        className="w-full px-3 py-2 rounded-xl border-2 border-black bg-white text-black text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#E11D48]"
                      />
                    ) : (
                      <p className="text-base font-bold truncate">{field.value}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
      {showFeedback && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Report an issue"><form onSubmit={submitFeedback} className="w-full max-w-lg rounded-2xl border-2 border-black bg-white p-5 text-black shadow-[5px_5px_0_#000] space-y-4"><div className="flex items-center justify-between"><h2 className="text-xl font-black">Report issue / feedback</h2><button type="button" onClick={() => setShowFeedback(false)} aria-label="Close" className="rounded-lg p-2"><X size={18} /></button></div><label className="block text-xs font-black uppercase">Category<select value={feedbackCategory} onChange={(event) => setFeedbackCategory(event.target.value)} className="mt-1 w-full rounded-lg border-2 border-black p-2 text-sm"><option value="bug">Bug</option><option value="ux">Usability</option><option value="feature">Feature idea</option><option value="access">Access issue</option></select></label><label className="block text-xs font-black uppercase">What happened?<textarea required minLength={4} maxLength={2000} rows={5} value={feedbackMessage} onChange={(event) => setFeedbackMessage(event.target.value)} className="mt-1 w-full rounded-lg border-2 border-black p-3 text-sm" /></label><button className="w-full rounded-xl border-2 border-black bg-[#E11D48] py-3 text-sm font-black text-white">Send feedback</button></form></div>}
      </div>
    </div>
  );
}





