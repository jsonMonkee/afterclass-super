'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Script from 'next/script';
import {
  Store,
  Plus,
  Sparkles,
  LogOut,
  CheckCircle2,
  Image as ImageIcon,
  User,
  Settings,
  Trash2,
  Sun,
  Moon,
  Upload,
} from 'lucide-react';
import DhandaCard from '../../../components/DhandaCard';
import { uploadImage } from '../../../lib/uploadImage';
import { useApiFetch, usePortalSignOut } from '../../../components/AppProviders';

export default function DhandaSellerPortal() {
  const router = useRouter();
  const apiFetch = useApiFetch();
  const handleLogout = usePortalSignOut();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('storefront');
  const [darkMode, setDarkMode] = useState(false);
  const [toast, setToast] = useState('');

  const [activeGigs, setActiveGigs] = useState([]);
  const [newGigTitle, setNewGigTitle] = useState('');
  const [newGigPrice, setNewGigPrice] = useState('');
  const [newGigCategory, setNewGigCategory] = useState('Assignments & Notes');
  const [savingBusiness, setSavingBusiness] = useState(false);
  const [promotionTier, setPromotionTier] = useState('Homepage Main Banner');
  const [promotionCategory, setPromotionCategory] = useState('Assignments & Notes');
  const [activePromotion, setActivePromotion] = useState(null);
  const [promotionBusy, setPromotionBusy] = useState(false);

  const [storefront, setStorefront] = useState({
    id: '', name: '', description: '', category: '', logo: '', image: '', phone: '', whatsapp: '',
    email: '', instagram: '', website: '', founder: '', businessType: '', priceRange: '', tagline: '',
    verified: false, owner: '',
  });

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const handleDhandaImageUpload = async (field, file) => {
    if (!file) return;
    try {
      const uploadedUrl = await uploadImage(file, 'dhanda', { apiFetch });
      setStorefront((prev) => ({ ...prev, [field]: uploadedUrl }));
      showToast('Image uploaded!');
    } catch (error) {
      showToast(error.message || 'Image upload failed.');
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function loadPortal() {
      try {
        const sessionResponse = await apiFetch('/api/auth/session', { cache: 'no-store' });
        const session = await sessionResponse.json();
        if (!session.authenticated || !['dhanda_vendor', 'superadmin'].includes(session.user?.role)) {
          router.push('/login?role=dhanda_vendor');
          return;
        }
        try {
          const response = await apiFetch('/api/dhanda/portal', { cache: 'no-store' });
          const data = await response.json();
          if (response.ok && data.success && !cancelled) {
            const business = data.publicBusiness || {};
            setUser({ ...session.user, businessName: business.name, email: business.email });
            setStorefront((prev) => ({
              ...prev,
              ...business,
              name: business.name || '',
              founder: business.founder || '',
              owner: business.owner || business.founder || '',
              logo: business.logo || '', image: business.image || '',
              phone: business.phone || '', whatsapp: business.whatsapp || '',
              email: business.email || '', instagram: business.instagram || '', website: business.website || '',
            }));
            setActiveGigs(
              (data.listings || []).map((item) => ({
                id: item.id,
                title: item.title,
                price: `₹${item.price}`,
                status: item.status.toUpperCase(),
                category: item.category,
              }))
            );
            setActivePromotion((data.promotions || []).find((item) => item.status === 'active') || null);
            setLoading(false);
            return;
          }
        } catch {
          // Graceful fallback when Supabase is not configured locally
        }
        if (cancelled) return;
        setUser({ ...session.user, businessName: session.user?.businessName || '', email: session.user?.email || '' });
        setLoading(false);
      } catch {
        if (!cancelled) setLoading(false);
      }
    }
    loadPortal();
    return () => {
      cancelled = true;
    };
  }, [router, apiFetch]);

  const readResponse = async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) throw new Error(data.detail || data.error || 'Request failed.');
    return data;
  };

  const saveBusiness = async () => {
    setSavingBusiness(true);
    try {
      const data = await readResponse(await apiFetch('/api/v1/dhanda/businesses', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: storefront.name, category: storefront.category, description: storefront.description,
          tagline: storefront.tagline, logoUrl: storefront.logo, imageUrl: storefront.image,
          founder: storefront.founder, instagram: storefront.instagram, phone: storefront.phone,
          whatsapp: storefront.whatsapp, email: storefront.email, website: storefront.website,
          priceRange: storefront.priceRange,
        }),
      }));
      const business = data.business || {};
      setStorefront((prev) => ({ ...prev, ...business, name: business.name || prev.name }));
      showToast('Dhanda profile saved.');
    } catch (error) {
      showToast(error.message || 'Could not save business profile.');
    } finally {
      setSavingBusiness(false);
    }
  };

  const handleAddGig = async (e) => {
    e.preventDefault();
    if (!newGigTitle.trim()) return;
    try {
      const data = await readResponse(await apiFetch('/api/v1/dhanda/listings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newGigTitle.trim(), price: Number(newGigPrice) || 199, category: newGigCategory, description: storefront.description || '' }),
      }));
      const item = data.data;
      setActiveGigs((prev) => [{ id: item.id, title: item.title, price: `₹${item.price}`, status: 'ACTIVE', category: item.category }, ...prev]);
      setNewGigTitle(''); setNewGigPrice('');
      showToast('Listing added to your storefront.');
    } catch (error) { showToast(error.message || 'Could not add listing.'); }
  };

  const handleDeleteGig = async (id) => {
    try {
      await readResponse(await apiFetch(`/api/v1/dhanda/listings/${id}`, { method: 'DELETE' }));
      setActiveGigs((prev) => prev.filter((g) => g.id !== id));
      showToast('Listing removed.');
    } catch (error) { showToast(error.message || 'Could not delete listing.'); }
  };

  const startPromotion = async () => {
    setPromotionBusy(true);
    try {
      const data = await readResponse(await apiFetch('/api/v1/dhanda/promotions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier: promotionTier, category: promotionTier === 'Category Spotlight' ? promotionCategory : undefined, tagline: storefront.tagline, imageUrl: storefront.image }),
      }));
      const checkout = data.checkout;
      if (!window.Razorpay) throw new Error('Razorpay Checkout did not load. Refresh and try again.');
      const razorpay = new window.Razorpay({
        key: checkout.keyId, amount: checkout.amount, currency: checkout.currency,
        name: 'Afterclass', description: `${promotionTier} · 7 days`, order_id: checkout.orderId,
        prefill: { name: checkout.ownerName, email: checkout.ownerEmail, contact: checkout.whatsapp },
        handler: async (payment) => {
          try {
            await readResponse(await apiFetch('/api/v1/dhanda/promotions/verify', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ razorpay_order_id: payment.razorpay_order_id, razorpay_payment_id: payment.razorpay_payment_id, razorpay_signature: payment.razorpay_signature }),
            }));
            setActivePromotion({ tier: promotionTier, status: 'active', ends_at: new Date(Date.now() + 7 * 86400000).toISOString() });
            showToast('Promotion payment verified and activated.');
          } catch (error) { showToast(error.message || 'Payment verification failed.'); }
          finally { setPromotionBusy(false); }
        },
        modal: { ondismiss: () => setPromotionBusy(false) },
      });
      razorpay.open();
    } catch (error) {
      showToast(error.message || 'Could not start promotion checkout.');
      setPromotionBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFDF5] flex items-center justify-center font-sans text-sm font-bold text-black">
        Loading Dhanda Owner Portal...
      </div>
    );
  }

  const pageBg = darkMode ? 'bg-[#0B0D13] text-slate-100' : 'bg-[#FFFDF5] text-black';
  const sidebarBg = darkMode ? 'bg-[#12151E] border-slate-800' : 'bg-white border-black';
  const cardBg = darkMode
    ? 'bg-[#12151E] border-0 text-slate-100 shadow-2xl'
    : 'bg-white border-[2.5px] border-black text-black shadow-[6px_6px_0px_#000]';
  const inputBg = darkMode
    ? 'bg-[#0B0D13] border-slate-700 text-slate-100 placeholder-slate-500'
    : 'bg-white border-black text-black';

  return (
    <div
      className={`h-screen flex flex-col overflow-hidden transition-colors ${pageBg}`}
      style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif" }}
    >
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      {/* Top Red Bar */}
      <header className="sticky top-0 z-30 bg-[#E11D48] text-white px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="font-arc-display text-xl sm:text-2xl font-black tracking-tight">afterclass</span>
          <span className="px-2 py-0.5 rounded bg-white/20 border border-white/30 text-white text-[10px] font-black uppercase">DHANDA</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-xl bg-black/25 hover:bg-black/40 text-white cursor-pointer"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {user?.role === 'superadmin' && (
            <Link
              href="/admin"
              className="hidden sm:inline-flex px-3 py-1.5 rounded-xl bg-white text-[#E11D48] text-xs font-black"
            >
              Super Admin
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut size={13} /> Exit
          </button>
        </div>
        <div className="arc-scallop-red-bottom pointer-events-none" />
      </header>

      {/* Mobile Tab Switcher (< lg) */}
      <div className={`lg:hidden px-4 py-3 border-b ${darkMode ? 'border-slate-800 bg-[#12151E]' : 'border-black/10 bg-white'} flex gap-2`}>
        {[
          { id: 'storefront', label: 'My Dhanda', icon: Store },
          { id: 'live', label: 'Live Profile', icon: CheckCircle2 },
          { id: 'profile', label: 'Afterclass Profile', icon: User },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer ${activeTab === tab.id
                ? 'bg-[#E11D48] text-white border-black'
                : darkMode
                  ? 'bg-slate-800/70 text-slate-200 border-slate-700'
                  : 'bg-[#FFFDF5] text-black border-black'
                }`}
            >
              <Icon size={14} /> {tab.label}
            </button>
          );
        })}
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-black text-white px-4 py-3 rounded-2xl border-2 border-[#E11D48] shadow-[4px_4px_0px_#E11D48] text-xs font-bold flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-400" />
          {toast}
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Desktop Left Sidebar */}
        <aside className={`hidden lg:flex w-64 shrink-0 border-r-[2.5px] flex-col justify-between p-4 overflow-y-auto ${sidebarBg}`}>
          <nav className="space-y-2">
            {[
              { id: 'storefront', label: 'My Dhanda & 2 Images', icon: Store },
              { id: 'live', label: 'Live Profile', icon: CheckCircle2 },
              { id: 'profile', label: 'Afterclass Profile', icon: User },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full px-4 py-3 rounded-2xl border-2 font-arc-display font-black text-sm flex items-center gap-2.5 cursor-pointer transition-all ${activeTab === tab.id
                    ? 'bg-[#E11D48] text-white border-black shadow-[3px_3px_0px_#000]'
                    : darkMode
                      ? 'bg-slate-800/60 text-slate-200 border-slate-700 hover:bg-slate-800'
                      : 'bg-white text-black border-black hover:bg-black/5'
                    }`}
                >
                  <Icon size={16} /> {tab.label}
                </button>
              );
            })}
          </nav>

          <div className={`pt-4 border-t ${darkMode ? 'border-slate-800' : 'border-black/10'} space-y-2`}>
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className={`w-full px-3 py-2.5 rounded-xl border-2 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                darkMode
                  ? 'border-slate-700 bg-slate-800/70 text-white hover:bg-slate-800'
                  : 'border-black bg-[#FFFDF5] text-black hover:bg-black/5'
              }`}
            >
              {darkMode ? <Sun size={14} /> : <Moon size={14} />}
              {darkMode ? 'Light Theme' : 'Dark Theme'}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full px-3 py-2.5 rounded-xl border-2 border-black bg-[#E11D48] text-white text-xs font-black shadow-[3px_3px_0px_#000] flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#881337] transition-colors"
            >
              <LogOut size={14} /> Logout
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 pt-6 pb-16">
          {activeTab === 'storefront' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className={`lg:col-span-7 ${cardBg} rounded-3xl p-5 sm:p-8 space-y-5`}>
                <div>
                  <h2 className="font-arc-display text-2xl font-black">My Dhanda & 2 Images</h2>
                  <p className="text-xs opacity-70 mt-1">
                    Customize your Dhanda card: Circular Logo, Background Cover Banner, and listings.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-black uppercase block mb-1.5">Business Name</label>
                    <input
                      value={storefront.name}
                      onChange={(e) => setStorefront({ ...storefront, name: e.target.value })}
                      className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm ${inputBg}`}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-black uppercase block mb-1.5">Category</label>
                    <input
                      value={storefront.category}
                      onChange={(e) => setStorefront({ ...storefront, category: e.target.value })}
                      className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm ${inputBg}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-black uppercase block mb-1.5">Description</label>
                  <textarea
                    rows={3}
                    value={storefront.description}
                    onChange={(e) => setStorefront({ ...storefront, description: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm ${inputBg}`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-black uppercase flex items-center gap-1.5 mb-1.5">
                      <ImageIcon size={14} /> 1. Circular Logo
                    </label>
                    <label
                      className={`aspect-video w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors p-3 ${
                        darkMode
                          ? 'border-slate-600 bg-[#0B0D13] hover:border-[#E11D48]'
                          : 'border-black/40 bg-[#FFFDF5] hover:border-[#E11D48]'
                      }`}
                    >
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => handleDhandaImageUpload('logo', e.target.files?.[0])}
                      />
                      <div className="w-16 h-16 rounded-full border-2 border-[#E11D48] bg-white flex items-center justify-center shrink-0 text-[#E11D48]">
                        <User size={26} />
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-wide opacity-75">
                        Upload circular logo
                      </span>
                    </label>
                  </div>

                  <div>
                    <label className="text-xs font-black uppercase flex items-center gap-1.5 mb-1.5">
                      <ImageIcon size={14} /> 2. Background Image
                    </label>
                    <label
                      className={`aspect-video w-full rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors p-3 ${
                        darkMode
                          ? 'border-slate-600 bg-[#0B0D13] hover:border-[#E11D48]'
                          : 'border-black/40 bg-[#FFFDF5] hover:border-[#E11D48]'
                      }`}
                    >
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => handleDhandaImageUpload('image', e.target.files?.[0])}
                      />
                      <Upload size={22} className="text-[#E11D48]" />
                      <span className="text-xs font-black text-center">Upload background image</span>
                    </label>
                  </div>
                </div>

                {/* Founder, Contact & Personal Website Link (shown in Explore Pop-up) */}
                <div className="pt-4 border-t border-black/10 space-y-4">
                  <div>
                    <h3 className="font-arc-display text-lg font-black">Explore Pop-Up Details & Links</h3>
                    <p className="text-xs opacity-70">
                      These details appear when students click Explore → on your Dhanda card.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-black uppercase block mb-1.5">Founder Name</label>
                      <input
                        value={storefront.founder}
                        onChange={(e) => setStorefront({ ...storefront, founder: e.target.value, owner: e.target.value })}
                        placeholder="e.g. Ananya Sen"
                        className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm ${inputBg}`}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-black uppercase block mb-1.5">Instagram ID</label>
                      <input
                        value={storefront.instagram}
                        onChange={(e) => setStorefront({ ...storefront, instagram: e.target.value })}
                        placeholder="@campuscraft.amity"
                        className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm ${inputBg}`}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-black uppercase block mb-1.5">Phone / WhatsApp</label>
                      <input
                        value={storefront.phone}
                        onChange={(e) => setStorefront({ ...storefront, phone: e.target.value, whatsapp: e.target.value.replace(/[^0-9]/g, '') })}
                        placeholder="+91 98300 00000"
                        className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm ${inputBg}`}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-black uppercase block mb-1.5">Email ID</label>
                      <input
                        type="email"
                        value={storefront.email}
                        onChange={(e) => setStorefront({ ...storefront, email: e.target.value })}
                        placeholder="founder@amity.edu"
                        className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm ${inputBg}`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-xs font-black uppercase block mb-1.5">Personal Website / Link</label>
                      <input
                        type="url"
                        value={storefront.website}
                        onChange={(e) => setStorefront({ ...storefront, website: e.target.value })}
                        placeholder="https://yourwebsite.com"
                        className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm ${inputBg}`}
                      />
                    </div>
                  </div>
                </div>

                <section className={`rounded-2xl border-2 p-4 space-y-3 ${darkMode ? 'border-slate-700 bg-[#0B0D13]' : 'border-black/15 bg-[#FFFDF5]'}`}>
                  <div>
                    <h3 className="font-arc-display font-black">Listings & gigs</h3>
                    <p className="text-xs opacity-70">Add offers to the public Dhanda listing feed.</p>
                  </div>
                  <form onSubmit={handleAddGig} className="grid grid-cols-1 sm:grid-cols-[1fr_170px_110px_auto] gap-2">
                    <input value={newGigTitle} onChange={(e) => setNewGigTitle(e.target.value)} required minLength={2} placeholder="Listing title" className={`px-3 py-2 rounded-xl border-2 text-sm ${inputBg}`} />
                    <select value={newGigCategory} onChange={(e) => setNewGigCategory(e.target.value)} className={`px-3 py-2 rounded-xl border-2 text-sm ${inputBg}`}><option>Assignments & Notes</option><option>Tech & Code</option><option>Design & Creative</option><option>Bakes & Treats</option><option>Photography & Media</option><option>Campus Services</option></select>
                    <input type="number" min="0" value={newGigPrice} onChange={(e) => setNewGigPrice(e.target.value)} placeholder="Price ₹" className={`px-3 py-2 rounded-xl border-2 text-sm ${inputBg}`} />
                    <button className="px-4 py-2 rounded-xl border-2 border-black bg-black text-white text-xs font-black">Add listing</button>
                  </form>
                  {activeGigs.length === 0 ? <p className="text-xs opacity-70">No listings yet.</p> : <div className="space-y-2">
                    {activeGigs.map((gig) => <div key={gig.id} className="flex items-center justify-between gap-3 rounded-xl border border-black/10 p-3">
                      <div className="min-w-0"><p className="text-sm font-bold truncate">{gig.title}</p><p className="text-xs opacity-70">{gig.category} · {gig.price}</p></div>
                      <button type="button" onClick={() => handleDeleteGig(gig.id)} className="p-2 rounded-lg border border-black/20" aria-label={`Delete ${gig.title}`}><Trash2 size={14} /></button>
                    </div>)}
                  </div>}
                </section>

                <section className={`rounded-2xl border-2 p-4 space-y-3 ${darkMode ? 'border-slate-700 bg-[#0B0D13]' : 'border-black/15 bg-[#FFFDF5]'}`}>
                  <div>
                    <h3 className="font-arc-display font-black">Promote Storefront</h3>
                    <p className="text-xs opacity-70">Boost your card with a seven day placement.</p>
                  </div>
                  {activePromotion && <p className="rounded-xl bg-emerald-100 text-emerald-900 p-3 text-xs font-bold">Active: {activePromotion.tier} · expires {new Date(activePromotion.ends_at).toLocaleDateString()}</p>}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select value={promotionTier} onChange={(e) => setPromotionTier(e.target.value)} className={`flex-1 px-3 py-2 rounded-xl border-2 text-sm ${inputBg}`}>
                      <option>Homepage Main Banner</option><option>Category Spotlight</option>
                    </select>
                    {promotionTier === 'Category Spotlight' && <select value={promotionCategory} onChange={(e) => setPromotionCategory(e.target.value)} className={`flex-1 px-3 py-2 rounded-xl border-2 text-sm ${inputBg}`}><option>Assignments & Notes</option><option>Tech & Code</option><option>Design & Creative</option><option>Bakes & Treats</option><option>Photography & Media</option><option>Campus Services</option></select>}
                    <span className="self-center text-xs font-black">{promotionTier === 'Homepage Main Banner' ? '₹299/wk' : '₹149/wk'}</span>
                    <button type="button" onClick={startPromotion} disabled={promotionBusy} className="px-4 py-2 rounded-xl border-2 border-black bg-[#E11D48] text-white text-xs font-black disabled:opacity-60">{promotionBusy ? 'Opening checkout…' : 'Promote'}</button>
                  </div>
                </section>

                <button
                  type="button"
                  onClick={saveBusiness}
                  disabled={savingBusiness}
                  className="w-full py-3 rounded-2xl border-2 border-black bg-[#E11D48] text-white font-arc-display font-black text-sm shadow-[4px_4px_0px_#000] cursor-pointer disabled:opacity-60"
                >
                  {savingBusiness ? 'Saving…' : 'Save My Dhanda'}
                </button>
              </div>

              {/* Right: Live DhandaCard Preview */}
              <div className={`lg:col-span-5 ${cardBg} rounded-3xl p-5 sm:p-6`}>
                <h3 className="text-xs font-black uppercase opacity-70 mb-4 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#E11D48]" /> Live Dhanda Card Preview
                </h3>
                <DhandaCard business={storefront} />
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className={`max-w-xl ${cardBg} rounded-3xl p-6 sm:p-8 space-y-5`}>
              <div className="border-b border-black/10 pb-4">
                <h2 className="font-arc-display text-2xl font-black">Afterclass Profile</h2>
                <p className="text-xs opacity-70 mt-1">Your verified Afterclass contact details.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: 'Name', value: storefront.founder || user?.name || '—' },
                  { label: 'Phone Number', value: storefront.phone || '—' },
                  { label: 'Email', value: storefront.email || user?.email || '—' },
                  { label: 'Instagram ID', value: storefront.instagram || '—' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`p-3.5 rounded-2xl border-2 ${
                      darkMode ? 'bg-[#0B0D13] border-slate-700' : 'bg-[#FFFDF5] border-black/15'
                    }`}
                  >
                    <p className="text-[11px] font-black uppercase tracking-wider opacity-60">{item.label}</p>
                    <p className="text-sm font-bold mt-1 truncate">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'live' && (() => {
            const liveFields = [
              { key: 'name', label: 'Business Name', value: storefront.name, placeholder: 'Business name' },
              { key: 'category', label: 'Category', value: storefront.category, placeholder: 'e.g. Design & Merch' },
              { key: 'description', label: 'Description', value: storefront.description, placeholder: 'Short description' },
              { key: 'founder', label: 'Founder Name', value: storefront.founder, placeholder: 'Founder name' },
              { key: 'instagram', label: 'Instagram ID', value: storefront.instagram, placeholder: '@username' },
              { key: 'phone', label: 'Phone / WhatsApp', value: storefront.phone || storefront.whatsapp, placeholder: '+91 ...' },
              { key: 'email', label: 'Email ID', value: storefront.email, placeholder: 'founder@amity.edu' },
              { key: 'website', label: 'Personal Website', value: storefront.website, placeholder: 'https://...' },
              { key: 'logo', label: 'Circular Logo', value: storefront.logo ? 'Uploaded' : '', readOnly: true },
              { key: 'image', label: 'Background Image', value: storefront.image ? 'Uploaded' : '', readOnly: true },
            ];
            const filledCount = liveFields.filter((f) => Boolean(f.value && String(f.value).trim())).length;
            return (
              <div className={`max-w-3xl ${cardBg} rounded-3xl p-5 sm:p-8 space-y-5`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/10 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 text-[11px] font-black uppercase mb-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Live on Website ({filledCount}/{liveFields.length} Filled)
                    </div>
                    <h2 className="font-arc-display text-2xl font-black">Live Dhanda Profile</h2>
                    <p className="text-xs opacity-70 mt-0.5">
                      Edit any live field below and save to update your public Dhanda card & Explore pop-up.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={saveBusiness}
                    disabled={savingBusiness}
                    className="px-4 py-2 rounded-xl border-2 border-black bg-[#E11D48] text-white text-xs font-black shadow-[3px_3px_0px_#000] cursor-pointer self-start sm:self-auto disabled:opacity-60"
                  >
                    {savingBusiness ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {liveFields.map((item) => {
                    const isFilled = Boolean(item.value && String(item.value).trim());
                    return (
                      <div
                        key={item.key}
                        className={`p-3.5 rounded-2xl border-2 space-y-1.5 ${
                          darkMode ? 'bg-[#0B0D13] border-slate-700' : 'bg-[#FFFDF5] border-black/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] font-black uppercase tracking-wider opacity-60">{item.label}</label>
                          {isFilled ? (
                            <span
                              className="w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0"
                              title="Filled"
                            >
                              <CheckCircle2 size={15} />
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-amber-500/15 text-amber-600 shrink-0">
                              Missing
                            </span>
                          )}
                        </div>
                        {item.readOnly ? (
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold truncate">{isFilled ? 'Uploaded' : 'Not uploaded'}</p>
                            <button
                              type="button"
                              onClick={() => setActiveTab('storefront')}
                              className="text-xs font-black text-[#E11D48] underline cursor-pointer"
                            >
                              Change
                            </button>
                          </div>
                        ) : (
                          <input
                            value={item.value || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (item.key === 'founder') {
                                setStorefront({ ...storefront, founder: val, owner: val });
                              } else if (item.key === 'phone') {
                                setStorefront({ ...storefront, phone: val, whatsapp: val.replace(/[^0-9]/g, '') });
                              } else {
                                setStorefront({ ...storefront, [item.key]: val });
                              }
                            }}
                            placeholder={item.placeholder}
                            className={`w-full px-3 py-2 rounded-xl border-2 text-sm font-semibold ${inputBg}`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </main>
      </div>
    </div>
  );
}

