'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { 
  LayoutDashboard, 
  Share2, 
  ShieldCheck, 
  CalendarDays, 
  BellRing, 
  FileSpreadsheet, 
  CreditCard, 
  UserCheck, 
  Settings, 
  ExternalLink,
  Search,
  Sparkles,
  Plus,
  RefreshCw,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  Save,
  KeyRound,
  Sun,
  Moon,
  Menu,
  X,
  TrendingUp,
  Users,
  Activity,
  Layers,
  BarChart3,
  Key,
  Copy,
  Eye,
  EyeOff,
  Trash2,
  Lock,
  FileText,
  Heart,
  MessageCircle,
  Share,
  LogOut,
  AlertCircle
} from 'lucide-react';

import SocialMediaHub from '../../components/SocialMediaHub';
import MainEventCard from '../../components/MainEventCard';
import DhandaCard from '../../components/DhandaCard';
import { useApiFetch, usePortalSignOut } from '../../components/AppProviders';
import { clerkEnabled } from '../../lib/authMode';
import { uploadImage } from '../../lib/uploadImage';

async function readJson(path, options = {}, fetcher = fetch) {
  const response = await fetcher(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail;
    const message = data.error || (typeof detail === 'string' ? detail : '') || `Request failed (${response.status}).`;
    throw new Error(message);
  }
  return data;
}

function matchesSearch(value, query) {
  return !query || String(value || '').toLowerCase().includes(query.toLowerCase());
}

function settingsFromResponse(data) {
  return {
    razorpayKeyId: data.razorpay_key_id || '', razorpayKeySecret: '', razorpayWebhookSecret: '',
    cloudinaryCloud: data.cloudinary_cloud_name || '', cloudinaryApiKey: data.cloudinary_api_key || '', cloudinaryApiSecret: '',
    supabaseUrl: data.supabase_url || '', supabasePublishableKey: '', groqApiKey: '',
  };
}

export default function SuperAdminPage() {
  const apiFetch = useApiFetch();
  const handleLogout = usePortalSignOut();
  const requestJson = useCallback((path, options) => readJson(path, options, apiFetch), [apiFetch]);
  // Theme State
  const [darkMode, setDarkMode] = useState(false);

  // Navigation State
  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // Data State
  const [sessionUser, setSessionUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [clubs, setClubs] = useState([]);
  const [clubsError, setClubsError] = useState('');
  const [events, setEvents] = useState([]);
  const [notices, setNotices] = useState([]);
  const [formsList, setFormsList] = useState([]);
  const [orders, setOrders] = useState([]);
  const [isRazorpayConfigured, setIsRazorpayConfigured] = useState(false);
  const [apiKeysList, setApiKeysList] = useState([]);
  const [adminStatus, setAdminStatus] = useState(null);
  const [profileSubmissions, setProfileSubmissions] = useState([]);
  const [submissionsFilter, setSubmissionsFilter] = useState('all');
  const [submissionsError, setSubmissionsError] = useState('');
  const [isRefreshingSubmissions, setIsRefreshingSubmissions] = useState(false);
  const [auditLogs, setAuditLogs] = useState([]);
  const [dataError, setDataError] = useState('');
  const [pendingAction, setPendingAction] = useState('');
  const [isSyncingOrders, setIsSyncingOrders] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);
  const [showAddKeyModal, setShowAddKeyModal] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState({});
  const [newKeyForm, setNewKeyForm] = useState({ label: '', key_value: '', category: 'Database' });
  const [isSyncingPosts, setIsSyncingPosts] = useState(false);

  // Selected Item Modals
  const [showCreateFormModal, setShowCreateFormModal] = useState(false);
  const [newGoogleForm, setNewGoogleForm] = useState({ title: '', category: 'Club Audition', google_form_url: '' });
  const [selectedClub, setSelectedClub] = useState(null);
  const [showNewNoticeModal, setShowNewNoticeModal] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // New Notice Form State
  const [newNotice, setNewNotice] = useState({
    title: '',
    category: 'Urgent Alert',
    badge: 'NEW',
    excerpt: ''
  });
  const [isReformattingNotice, setIsReformattingNotice] = useState(false);

  // Instagram Analytics State
  const [instagramPosts, setInstagramPosts] = useState([]);

  // Settings State
  const [settings, setSettings] = useState({
    razorpayKeyId: '', razorpayKeySecret: '', razorpayWebhookSecret: '',
    cloudinaryCloud: '', cloudinaryApiKey: '', cloudinaryApiSecret: '',
    supabaseUrl: '', supabasePublishableKey: '', groqApiKey: '',
  });
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsConfigured, setSettingsConfigured] = useState({});
  const [activeSettingsSection, setActiveSettingsSection] = useState('all'); // 'all', 'payments', 'storage', 'ai', 'campus'
  const [showSecrets, setShowSecrets] = useState({
    razorpaySecret: false,
    razorpayWebhook: false,
    cloudinarySecret: false,
    supabaseKey: false,
    groqKey: false
  });

  const [submittedEvents, setSubmittedEvents] = useState([]);
  const [adminAccounts, setAdminAccounts] = useState([]);
  const [onboardingApplications, setOnboardingApplications] = useState([]);
  const [dhandaBusinesses, setDhandaBusinesses] = useState([]);
  const [dhandaPromotions, setDhandaPromotions] = useState([]);
  const [monitoringOverview, setMonitoringOverview] = useState(null);
  const [monitoringLogs, setMonitoringLogs] = useState([]);
  const [monitoringErrors, setMonitoringErrors] = useState([]);
  const [adminFeedback, setAdminFeedback] = useState([]);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accountForm, setAccountForm] = useState({ role: 'club_lead', username: '', email: '', fullName: '', phone: '', instagram: '', department: '', batch: '', clubId: '', businessName: '', category: '', website: '', applicationId: '' });
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [editingBusiness, setEditingBusiness] = useState(null);
  const [editEvent, setEditEvent] = useState(null);
  const [rejectingEvent, setRejectingEvent] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [socialDraftEvent, setSocialDraftEvent] = useState(null);

  const clubAdmins = adminAccounts.filter((account) => account.role === 'club_lead').map((account) => ({ ...account, name: account.fullName || account.username, club: account.clubId || 'Club portal', phone: account.phone || '—', department: account.department || '—', batch: account.batch || '—', instagram: account.instagram || '—', status: account.status === 'active' ? 'Active' : 'Paused' }));
  const dhandaAdmins = adminAccounts.filter((account) => account.role === 'dhanda_vendor').map((account) => ({ ...account, name: account.fullName || account.username, business: account.businessName || 'Dhanda storefront', category: account.category || '—', phone: account.phone || '—', instagram: account.instagram || '—', website: account.website || '—', status: account.status === 'active' ? 'Active' : 'Paused' }));

  const refreshAccounts = async () => {
    const [accounts, applications, businesses, promotions] = await Promise.all([
      requestJson('/api/v1/admin/accounts'), requestJson('/api/v1/admin/onboarding'), requestJson('/api/v1/admin/dhanda/businesses'), requestJson('/api/v1/dhanda/promotions'),
    ]);
    setAdminAccounts(accounts.data || []);
    setOnboardingApplications(applications.data || []);
    setDhandaBusinesses(businesses.data || []);
    setDhandaPromotions(promotions.banners || []);
  };

  const createAdminAccount = async (event) => {
    event.preventDefault();
    try {
      const result = await requestJson('/api/v1/admin/accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...accountForm, provisionClerk: clerkEnabled }) });
      setCreatedCredentials({ account: result.account, password: result.temporaryPassword });
      setShowAccountModal(false);
      setAccountForm({ role: 'club_lead', username: '', email: '', fullName: '', phone: '', instagram: '', department: '', batch: '', clubId: '', businessName: '', category: '', website: '', applicationId: '' });
      await refreshAccounts();
      showToast('Portal account created. Copy the temporary credentials now.');
    } catch (error) { showToast(error.message); }
  };

  const setPortalAccountStatus = async (account) => {
    const status = String(account.status).toLowerCase() === 'active' ? 'paused' : 'active';
    try {
      await requestJson(`/api/v1/admin/accounts/${account.id}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      setAdminAccounts((items) => items.map((item) => item.id === account.id ? { ...item, status } : item));
    } catch (error) { showToast(error.message); }
  };

  const saveEventEdit = async (event) => {
    event.preventDefault();
    try {
      const result = await requestJson(`/api/v1/events/${editEvent.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editEvent) });
      setSubmittedEvents((items) => items.map((item) => item.id === editEvent.id ? result.data : item));
      setEvents((items) => items.map((item) => item.id === editEvent.id ? result.data : item));
      setEditEvent(null); showToast('Event updated.');
    } catch (error) { showToast(error.message); }
  };

  const rejectEvent = async (event) => {
    event.preventDefault();
    if (!rejectingEvent) return;
    try {
      const result = await requestJson(`/api/v1/events/${rejectingEvent.id}/reject`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: rejectReason }) });
      setSubmittedEvents((items) => items.map((item) => item.id === rejectingEvent.id ? result.data : item));
      setEvents((items) => items.filter((item) => item.id !== rejectingEvent.id));
      setRejectingEvent(null); setRejectReason(''); showToast('Event rejected with feedback.');
    } catch (error) { showToast(error.message); }
  };

  const updateDhandaBusiness = async (business, changes) => {
    try {
      const result = await requestJson(`/api/v1/admin/dhanda/businesses/${business.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes) });
      setDhandaBusinesses((items) => items.map((item) => item.id === business.id ? result.business : item));
      setEditingBusiness(null); showToast('Store updated.');
    } catch (error) { showToast(error.message); }
  };

  const grantStorePromotion = async (business) => {
    try {
      await requestJson('/api/v1/admin/dhanda/promotions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ businessId: business.id, tier: 'Homepage Main Banner', days: 7 }) });
      showToast('Seven day homepage promotion granted.');
      const [updated, promos] = await Promise.all([requestJson('/api/v1/admin/dhanda/businesses'), requestJson('/api/v1/dhanda/promotions')]);
      setDhandaBusinesses(updated.data || []);
      setDhandaPromotions(promos.banners || []);
    } catch (error) { showToast(error.message); }
  };

  const approveSubmittedEvent = async (eventId) => {
    setPendingAction(`approve:${eventId}`);
    try {
      const res = await requestJson(`/api/v1/events/${eventId}/approve`, { method: 'POST' });
      setSubmittedEvents((prev) => prev.map((ev) => (ev.id === eventId ? res.data : ev)));
      setEvents((prev) => [res.data, ...prev.filter((event) => event.id !== eventId)]);
      showToast('Event approved and is now live on the website!');
      await refreshAudit();
      return true;
    } catch (err) {
      showToast(err.message || 'Could not approve event');
      return false;
    } finally {
      setPendingAction('');
    }
  };

  const deleteSubmittedEvent = async (eventId) => {
    setPendingAction(`delete-evt:${eventId}`);
    try {
      await requestJson(`/api/v1/events/${eventId}`, { method: 'DELETE' });
      setSubmittedEvents((prev) => prev.filter((ev) => ev.id !== eventId));
      setEvents((prev) => prev.filter((event) => event.id !== eventId));
      showToast('Event removed.');
      await refreshAudit();
    } catch (err) {
      showToast(err.message || 'Could not remove event');
    } finally {
      setPendingAction('');
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  const refreshAudit = async () => {
    try {
      const data = await requestJson('/api/v1/admin/audit');
      setAuditLogs(data.audit || []);
    } catch {
      setAuditLogs([]);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function loadAdminData() {
      try {
        const session = await requestJson('/api/auth/session');
        if (cancelled) return;
        setSessionUser(session.user || null);
        setAuthChecked(true);
        if (session.user?.role !== 'superadmin') return;

        const results = await Promise.allSettled([
          requestJson('/api/v1/socials/posts'),
          requestJson('/api/v1/notices'),
          requestJson('/api/v1/forms'),
          requestJson('/api/v1/apikeys'),
          requestJson('/api/v1/payments/orders'),
          requestJson('/api/v1/settings'),
          requestJson('/api/v1/admin/status'),
          requestJson('/api/v1/admin/events'),
          requestJson('/api/v1/admin/audit'),
          requestJson('/api/v1/clubs'),
          requestJson('/api/v1/events?include_pending=true'),
          requestJson('/api/v1/admin/accounts'),
          requestJson('/api/v1/admin/onboarding'),
          requestJson('/api/v1/admin/dhanda/businesses'),
          requestJson('/api/v1/dhanda/promotions'),
          requestJson('/api/v1/admin/monitoring/overview'),
          requestJson('/api/v1/admin/monitoring/logs?kind=activity'),
          requestJson('/api/v1/admin/monitoring/logs?kind=errors'),
          requestJson('/api/v1/admin/feedback'),
          requestJson('/api/v1/admin/submissions'),
        ]);
        if (cancelled) return;
        const [posts, noticesData, forms, keys, payments, settingsData, status, eventData, audit, clubsData, submittedEventsData, accountsData, onboardingData, businessesData, promotionsData, monitoringData, logsData, errorsData, feedbackData, submissionsData] = results;
        if (submissionsData?.status === 'fulfilled') {
          setProfileSubmissions(submissionsData.value.submissions || []);
          setSubmissionsError(submissionsData.value.error || submissionsData.value.note || '');
        } else if (submissionsData?.status === 'rejected') {
          setSubmissionsError(submissionsData.reason?.message || 'Could not load submissions.');
        }
        if (submittedEventsData?.status === 'fulfilled') setSubmittedEvents(submittedEventsData.value.data || []);
        if (submittedEventsData?.status === 'fulfilled') {
          const states = Object.fromEntries(((eventData.status === 'fulfilled' && eventData.value.events) || []).map((item) => [item.event_id, item]));
          setEvents((submittedEventsData.value.data || []).filter((event) => event.status === 'approved').map((event) => ({ ...event, featured: !!(states[event.id]?.featured ?? event.featured), attendees: states[event.id]?.registrations || 0 })));
        }
        if (accountsData.status === 'fulfilled') setAdminAccounts(accountsData.value.data || []);
        if (onboardingData.status === 'fulfilled') setOnboardingApplications(onboardingData.value.data || []);
        if (businessesData.status === 'fulfilled') setDhandaBusinesses(businessesData.value.data || []);
        if (promotionsData.status === 'fulfilled') setDhandaPromotions(promotionsData.value.banners || []);
        if (monitoringData.status === 'fulfilled') setMonitoringOverview(monitoringData.value);
        if (logsData.status === 'fulfilled') setMonitoringLogs(logsData.value.logs || []);
        if (errorsData.status === 'fulfilled') setMonitoringErrors(errorsData.value.logs || []);
        if (feedbackData.status === 'fulfilled') setAdminFeedback(feedbackData.value.data || []);
        if (posts.status === 'fulfilled') setInstagramPosts(posts.value.posts || []);
        if (noticesData.status === 'fulfilled') setNotices(noticesData.value.data || []);
        if (forms.status === 'fulfilled') setFormsList(forms.value.data || []);
        if (keys.status === 'fulfilled') setApiKeysList(keys.value.data || []);
        if (payments.status === 'fulfilled') {
          setOrders(payments.value.orders || []);
          setIsRazorpayConfigured(!!payments.value.configured);
        }
        if (settingsData.status === 'fulfilled') {
          setSettings(settingsFromResponse(settingsData.value.data));
          setSettingsConfigured(settingsData.value.data);
        }
        if (status.status === 'fulfilled') setAdminStatus(status.value);
        if (audit.status === 'fulfilled') setAuditLogs(audit.value.audit || []);
        if (clubsData.status === 'fulfilled') {
          setClubs(clubsData.value.data || []);
          setClubsError('');
        } else {
          setClubsError(clubsData.reason?.message || 'Clubs could not be loaded.');
        }
        const failed = results.filter(result => result.status === 'rejected').length;
        setDataError(failed ? `${failed} admin data source${failed === 1 ? '' : 's'} could not be loaded. Check the relevant tab for details.` : '');
      } catch {
        if (!cancelled) setAuthChecked(true);
      }
    }
    loadAdminData();
    return () => { cancelled = true; };
  }, []);

  // API Key & Secret Notes Handlers
  const handleCreateApiKey = async (e) => {
    e.preventDefault();
    if (!newKeyForm.label.trim() || !newKeyForm.key_value.trim()) return;
    setPendingAction('create-key');
    try {
      const data = await requestJson('/api/v1/apikeys', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newKeyForm),
      });
      setApiKeysList(prev => [data.data, ...prev]);
      setShowAddKeyModal(false);
      setNewKeyForm({ label: '', key_value: '', category: 'Database' });
      showToast('Secret encrypted and saved.');
      refreshAudit();
    } catch (error) {
      showToast(error.message);
    } finally {
      setPendingAction('');
    }
  };

  const handleDeleteApiKey = async (id) => {
    if (!window.confirm('Permanently delete this stored secret?')) return;
    setPendingAction(`delete-key:${id}`);
    try {
      await requestJson(`/api/v1/apikeys/${id}`, { method: 'DELETE' });
      setApiKeysList(prev => prev.filter(key => key.id !== id));
      setRevealedKeys(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      showToast('Stored secret deleted.');
      refreshAudit();
    } catch (error) {
      showToast(error.message);
    } finally {
      setPendingAction('');
    }
  };

  const revealKey = async (id) => {
    const data = await requestJson(`/api/v1/apikeys/${id}/reveal`);
    return data.data.key_value;
  };

  const toggleRevealedKey = async (id) => {
    if (revealedKeys[id]) {
      setRevealedKeys(prev => ({ ...prev, [id]: '' }));
      return;
    }
    setPendingAction(`reveal-key:${id}`);
    try {
      const value = await revealKey(id);
      setRevealedKeys(prev => ({ ...prev, [id]: value }));
    } catch (error) {
      showToast(error.message);
    } finally {
      setPendingAction('');
    }
  };

  const copyToClipboard = async (item) => {
    try {
      const text = revealedKeys[item.id] || await revealKey(item.id);
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${item.label} to clipboard.`);
    } catch (error) {
      showToast(error.message || 'Clipboard access failed.');
    }
  };

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}.`);
    } catch {
      showToast('Clipboard access failed.');
    }
  };

  const handleSaveSystemSettings = async () => {
    setIsSavingSettings(true);
    try {
      await requestJson('/api/v1/settings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          razorpay_key_id: settings.razorpayKeyId,
          razorpay_key_secret: settings.razorpayKeySecret,
          razorpay_webhook_secret: settings.razorpayWebhookSecret,
          cloudinary_cloud_name: settings.cloudinaryCloud,
          cloudinary_api_key: settings.cloudinaryApiKey,
          cloudinary_api_secret: settings.cloudinaryApiSecret,
          supabase_url: settings.supabaseUrl,
          supabase_publishable_key: settings.supabasePublishableKey,
          groq_api_key: settings.groqApiKey,
        }),
      });
      const saved = await requestJson('/api/v1/settings');
      setSettings(settingsFromResponse(saved.data));
      setSettingsConfigured(saved.data);
      showToast('Settings saved to backend .env.');
      const status = await requestJson('/api/v1/admin/status');
      setAdminStatus(status);
      refreshAudit();
    } catch (error) {
      showToast(error.message);
    } finally {
      setIsSavingSettings(false);
    }
  };

  const reloadSettings = async () => {
    try {
      const data = await requestJson('/api/v1/settings');
      setSettings(settingsFromResponse(data.data));
      setSettingsConfigured(data.data);
      showToast('Settings reloaded from backend .env.');
    } catch (error) {
      showToast(error.message);
    }
  };

  // Google Form Creator - persists to database
  const handleCreateGoogleForm = async (e) => {
    e.preventDefault();
    if (!newGoogleForm.title.trim() || !newGoogleForm.google_form_url.trim()) return;
    setPendingAction('create-form');
    try {
      const data = await requestJson('/api/v1/forms', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newGoogleForm),
      });
      setFormsList(prev => [data.form, ...prev]);
      setShowCreateFormModal(false);
      setNewGoogleForm({ title: '', category: 'Club Audition', google_form_url: '' });
      showToast('Google Form linked.');
      refreshAudit();
    } catch (error) {
      showToast(error.message);
    } finally {
      setPendingAction('');
    }
  };

  const deleteRecord = async (type, id) => {
    if (!window.confirm(`Delete this ${type}? This cannot be undone.`)) return;
    setPendingAction(`delete-${type}:${id}`);
    try {
      await requestJson(`/api/v1/${type}/${id}`, { method: 'DELETE' });
      if (type === 'notices') setNotices(prev => prev.filter(item => item.id !== id));
      if (type === 'forms') setFormsList(prev => prev.filter(item => item.id !== id));
      showToast(`${type === 'notices' ? 'Notice' : 'Form'} deleted.`);
      refreshAudit();
    } catch (error) {
      showToast(error.message);
    } finally {
      setPendingAction('');
    }
  };

  // Club Ownership Handlers
  const handleTransferOwnership = async (clubId, newOwnerName, newEmail) => {
    if (!newOwnerName.trim() || !newEmail.trim()) {
      showToast('Lead name and a valid email are required.');
      return;
    }
    setIsTransferring(true);
    try {
      const data = await requestJson('/api/v1/clubs', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clubId, lead: newOwnerName.trim(), leadEmail: newEmail.trim().toLowerCase() }),
      });
      setClubs(prev => prev.map(club => club.id === clubId ? data.data : club));
      setSelectedClub(null);
      showToast('Club ownership transferred and saved.');
      refreshAudit();
    } catch (error) {
      showToast(error.message);
    } finally {
      setIsTransferring(false);
    }
  };

  // Notice Creator - pushes live to backend database & broadcasts to site
  const handleCreateNotice = async (e) => {
    e.preventDefault();
    if (!newNotice.title.trim()) return;

    setPendingAction('create-notice');
    try {
      const data = await requestJson('/api/v1/notices', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newNotice.title, category: newNotice.category,
          badge: newNotice.badge || 'NEW', excerpt: newNotice.excerpt,
        }),
      });
      setNotices(prev => [data.notice, ...prev]);
      setShowNewNoticeModal(false);
      setNewNotice({ title: '', category: 'Urgent Alert', badge: 'NEW', excerpt: '' });
      showToast('Campus notice published.');
      refreshAudit();
    } catch (error) {
      showToast(error.message);
    } finally {
      setPendingAction('');
    }
  };

  // AI Notice Reformatting via Groq LLM
  const handleAiReformatNotice = async () => {
    const textToFormat = newNotice.excerpt.trim() || newNotice.title.trim();
    if (!textToFormat) {
      showToast('Please type some rough draft notes or title first.');
      return;
    }

    setIsReformattingNotice(true);
    try {
      const data = await requestJson('/api/v1/notices/ai-reformat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rough_text: textToFormat,
          tone: 'Authoritative & Engaging Campus Circular'
        })
      });
      if (data.success && data.reformatted) {
        setNewNotice({
          title: data.reformatted.title || newNotice.title,
          category: data.reformatted.category || newNotice.category,
          badge: data.reformatted.badge || newNotice.badge || 'OFFICIAL',
          excerpt: data.reformatted.excerpt || newNotice.excerpt
        });
        showToast('Notice reformatted with Groq AI!');
      } else {
        showToast(data.detail || 'AI Reformat error');
      }
    } catch (err) {
      showToast(err.message || 'Failed to connect to AI reformat service.');
    } finally {
      setIsReformattingNotice(false);
    }
  };

  // Refresh saved Instagram publication records
  const handleSyncInstagramPosts = async () => {
    setIsSyncingPosts(true);
    try {
      const data = await requestJson('/api/v1/socials/posts');
      setInstagramPosts(data.posts || []);
      showToast('Saved Instagram posts refreshed.');
    } catch (error) {
      showToast(error.message);
    } finally {
      setIsSyncingPosts(false);
    }
  };

  const syncOrders = async () => {
    setIsSyncingOrders(true);
    try {
      const data = await requestJson('/api/v1/payments/orders');
      setOrders(data.orders || []);
      setIsRazorpayConfigured(!!data.configured);
      showToast('Razorpay orders refreshed.');
    } catch (error) {
      showToast(error.message);
    } finally {
      setIsSyncingOrders(false);
    }
  };

  const handleRefundOrder = async (order) => {
    if (!window.confirm(`Refund the full remaining amount for ${order.orderId}? This creates a real Razorpay refund.`)) return;
    setPendingAction(`refund:${order.orderId}`);
    try {
      await requestJson(`/api/v1/payments/refund/${order.paymentId || order.orderId}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Refund requested by superadmin' }),
      });
      showToast('Razorpay refund created. Refreshing its current status.');
      await syncOrders();
      refreshAudit();
    } catch (error) {
      showToast(error.message);
    } finally {
      setPendingAction('');
    }
  };

  const toggleEventFeature = async (event) => {
    setPendingAction(`feature:${event.id}`);
    try {
      const data = await requestJson(`/api/v1/admin/events/${event.id}/feature`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: event.title, featured: !event.featured }),
      });
      setEvents(prev => prev.map(item => item.id === event.id ? { ...item, featured: data.featured } : item));
      showToast(data.featured ? 'Event featured.' : 'Event removed from featured.');
      refreshAudit();
    } catch (error) {
      showToast(error.message);
    } finally {
      setPendingAction('');
    }
  };

  const exportRegistrations = async (event) => {
    setPendingAction(`export:${event.id}`);
    try {
      const response = await apiFetch(`/api/v1/admin/events/${event.id}/registrations.csv`);
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'RSVP export failed.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${event.id}-registrations.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      showToast(event.attendees ? 'RSVP CSV downloaded.' : 'No registrations yet; an empty CSV was downloaded.');
    } catch (error) {
      showToast(error.message);
    } finally {
      setPendingAction('');
    }
  };

  // Style Tokens based on theme
  const theme = {
    bgPage: darkMode ? 'bg-[#0d0407]' : 'bg-[#FFFDF5]',
    textPrimary: darkMode ? 'text-[#FFFDF5]' : 'text-[#140508]',
    textMuted: darkMode ? 'text-neutral-400' : 'text-neutral-600',
    headerBg: darkMode ? 'bg-[#15070c]' : 'bg-[#FFFDF5]',
    cardBg: darkMode ? 'bg-[#180a11]' : 'bg-white',
    subCardBg: darkMode ? 'bg-[#220d18]' : 'bg-[#FFFDF5]',
    border: darkMode ? 'border-[#E11D48]/40' : 'border-black',
    cardBorder: darkMode ? 'border-[#E11D48]/50' : 'border-black',
    shadow: darkMode ? 'shadow-[4px_4px_0_0_#E11D48]' : 'shadow-[4px_4px_0_0_#000]',
    shadowSm: darkMode ? 'shadow-[2px_2px_0_0_#E11D48]' : 'shadow-[2px_2px_0_0_#000]',
    inputBg: darkMode ? 'bg-[#250f1b] text-white placeholder-neutral-400' : 'bg-[#FFFDF5] text-black placeholder-neutral-500',
    buttonOutline: darkMode 
      ? 'bg-[#250f1b] text-white hover:bg-[#341526] border-[#E11D48]/40' 
      : 'bg-white text-black hover:bg-neutral-100 border-black',
    divideColor: darkMode ? 'divide-[#E11D48]/20' : 'divide-neutral-100',
    itemBorder: darkMode ? 'border-[#E11D48]/30' : 'border-neutral-200'
  };

  const query = searchQuery.trim().toLowerCase();
  const filteredClubs = clubs.filter(club => matchesSearch(`${club.name} ${club.lead} ${club.leadEmail} ${club.category}`, query));
  const filteredEvents = events.filter(event => matchesSearch(`${event.title} ${event.organizer} ${event.location}`, query));
  const filteredNotices = notices.filter(notice => matchesSearch(`${notice.title} ${notice.category} ${notice.excerpt}`, query));
  const filteredForms = formsList.filter(form => matchesSearch(`${form.title} ${form.category}`, query));
  const filteredOrders = orders.filter(order => matchesSearch(`${order.orderId} ${order.title} ${order.user} ${order.email}`, query));
  const filteredKeys = apiKeysList.filter(item => matchesSearch(`${item.label} ${item.category}`, query));
  const paymentVolume = orders
    .filter(order => ['captured', 'partially_refunded'].includes(order.status))
    .reduce((total, order) => total + Number(order.amount) - Number(order.amountRefunded || 0), 0);

  if (!authChecked) {
    return <div className={`min-h-screen ${theme.bgPage} ${theme.textPrimary} flex items-center justify-center p-6`}><p className="font-bold">Checking superadmin session...</p></div>;
  }

  if (sessionUser?.role !== 'superadmin') {
    return (
      <div className="min-h-screen bg-[#E11D48] flex items-center justify-center p-6">
        <div className={`max-w-md border-2 border-black bg-white text-black rounded-2xl p-6 ${theme.shadow} text-center space-y-4`}>
          <ShieldCheck className="w-10 h-10 text-[#E11D48] mx-auto" />
          <h1 className="text-2xl font-black font-arc-display">Superadmin access required</h1>
          <p className="text-sm text-neutral-600">Sign in with an authorized superadmin account to manage the platform.</p>
          <Link href="/login" className="inline-block bg-[#E11D48] text-white font-black text-sm px-5 py-2.5 rounded-xl border-2 border-black">Go to login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`admin-shell min-h-screen min-w-0 ${theme.bgPage} ${theme.textPrimary} flex flex-col font-sans transition-colors duration-300`}>
      
      {/* Toast Notification */}
      {toastMessage && (
        <div role="status" className={`fixed bottom-4 right-4 left-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 max-w-sm sm:max-w-md ${darkMode ? 'bg-[#E11D48] text-white' : 'bg-[#140508] text-[#FFFDF5]'} border-2 border-black px-4 py-3 rounded-xl shadow-[4px_4px_0_0_rgba(136,19,55,0.35)] flex items-center gap-3`}>
          <Sparkles className="w-5 h-5 text-white" />
          <span className="font-bold text-sm">{toastMessage}</span>
        </div>
      )}

      {/* Top Banner Navigation - Solid Red Brand Theme with Integrated Downward Scallop */}
      <header className="sticky top-0 z-40 bg-[#E11D48] text-white">
        <div className="w-full px-3 sm:px-6 lg:px-8 min-h-16 py-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {/* Mobile Sidebar Hamburger Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-xl border-2 border-black bg-white text-black hover:bg-neutral-100 transition-colors shadow-[2px_2px_0_0_#000]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="min-w-0">
              <span className="text-[clamp(1.35rem,5vw,2.25rem)] leading-none font-black tracking-tight font-arc-display flex items-center gap-2 text-white">
                <span className="whitespace-nowrap">afterclass</span>
                <span className="hidden min-[420px]:inline-block bg-[#FACC15] text-black text-[10px] sm:text-xs font-black italic px-2 sm:px-3 py-1 rounded-lg uppercase tracking-wider border-2 border-black shadow-[3px_3px_0_0_#000] -rotate-1">SUPERADMIN</span>
              </span>
            </div>
          </div>

          {/* Quick Search, Theme Toggle & Status */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden md:flex items-center gap-2 bg-white/10 border-2 border-white/20 rounded-lg px-3 py-1.5 text-white">
              <Search className="w-4 h-4 text-white/70" />
              <input 
                type="text" 
                placeholder="Search clubs, events, users..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent text-sm focus:outline-none w-44 lg:w-56 text-white placeholder-white/60"
              />
            </div>

            {/* Dark / Light Mode Switcher */}
            <button
              type="button"
              onClick={() => {
                const nextMode = !darkMode;
                setDarkMode(nextMode);
                showToast(`Switched to ${nextMode ? 'Dark' : 'Light'} Mode`);
              }}
              aria-label={`Switch to ${darkMode ? 'light' : 'dark'} mode`}
              aria-pressed={darkMode}
              className="h-11 w-11 sm:w-auto shrink-0 rounded-full border border-white/30 bg-[#140508]/15 px-0 sm:px-3.5 text-white shadow-sm backdrop-blur-sm hover:border-white/50 hover:bg-black/20 active:bg-black/30 transition-colors flex items-center justify-center gap-2.5"
            >
              {darkMode ? <Sun className="h-[18px] w-[18px]" strokeWidth={1.8} /> : <Moon className="h-[18px] w-[18px]" strokeWidth={1.8} />}
              <span className="hidden sm:inline text-xs font-bold tracking-wide">{darkMode ? 'Light mode' : 'Dark mode'}</span>
            </button>

          </div>
        </div>

        {/* Integrated Downward Red Scallop Ribbon (replacing black line) */}
        <div 
          aria-hidden="true" 
          className="w-full h-3.5 overflow-hidden leading-none relative z-10 pointer-events-none -mb-3.5"
          style={{
            backgroundImage: `radial-gradient(circle at 10px 0px, #E11D48 10px, transparent 10.5px)`,
            backgroundSize: '20px 14px',
            backgroundRepeat: 'repeat-x'
          }}
        />
      </header>

      {/* Main Container - Full-bleed with fixed desktop left sidebar */}
      <div className="relative z-10 flex-1 w-full flex flex-col md:flex-row">
        
        {/* Mobile Backdrop Overlay */}
        <div 
          onClick={() => setMobileMenuOpen(false)}
          className={`fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-xs transition-opacity duration-300 ${
            mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden="true"
        />

        {/* Sidebar Nav - Docked fixed full-height panel on the left (replaces floating card) */}
        <aside className={`
          fixed md:sticky top-0 md:top-16 bottom-0 left-0 z-50 md:z-20
          w-64 max-w-[85vw] md:w-64 shrink-0 flex flex-col
          transform transition-transform duration-300 ease-out md:translate-x-0
          ${mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          h-full md:h-[calc(100vh-4rem)] overflow-y-auto
          p-4 md:pt-8 md:pb-8 md:px-4 ${theme.cardBg}
          border-r-2 ${theme.border}
          shadow-2xl md:shadow-none
        `}>
          {/* Mobile Drawer Header */}
          <div className="flex items-center justify-between pb-3 mb-3 border-b-2 md:hidden border-black/10 dark:border-white/10">
            <span className="font-extrabold text-sm tracking-tight font-arc-display">
              afterclass <span className="text-[10px] bg-[#E11D48] text-white px-1.5 py-0.5 rounded font-black">ADMIN</span>
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className={`p-1.5 rounded-lg border-2 ${theme.border} ${theme.cardBg} hover:bg-[#E11D48] hover:text-white transition-colors`}
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Links: Grouped sidebar sections */}
          <div className="flex flex-col gap-4 pt-4 sm:pt-6">
            {[
              {
                label: 'Operations',
                items: [
                  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: 'Live' },
                  { id: 'submissions', label: 'Submissions', icon: UserCheck, count: profileSubmissions.filter((s) => s.status === 'pending').length, isPending: true },
                  { id: 'dhanda', label: 'Dhanda', icon: Layers, count: profileSubmissions.filter((s) => (s.profile_type || '').toLowerCase() === 'dhanda' && s.status === 'pending').length, isPending: true },
                  { id: 'clubs', label: 'Clubs & Owners', icon: ShieldCheck, count: clubs.length },
                  { id: 'events', label: 'Events Management', icon: CalendarDays, count: events.length + submittedEvents.length },
                  { id: 'notices', label: 'Notices Broadcast', icon: BellRing, count: notices.length },
                ],
              },
              {
                label: 'Growth & Payments',
                items: [
                  { id: 'socials', label: 'Social Media Hub', icon: Share2 },
                  { id: 'forms', label: 'Google Forms', icon: FileSpreadsheet, badge: `${formsList.length} active` },
                  { id: 'razorpay', label: 'Razorpay Ledger', icon: CreditCard },
                ],
              },
              {
                label: 'System',
                items: [
                  { id: 'manage-admins', label: 'Manage Admin', icon: UserCheck, count: adminAccounts.length },
                  { id: 'monitoring', label: 'Pilot & Monitoring', icon: Activity, count: adminFeedback.length },
                  { id: 'apikeys', label: 'API Keys & Notes', icon: Key },
                  { id: 'profile', label: 'SuperAdmin Profile', icon: UserCheck },
                  { id: 'settings', label: 'System Settings', icon: Settings },
                ],
              },
            ].map((group) => (
              <div key={group.label} className="flex flex-col gap-1.5">
                <div className={`px-3 text-[10px] font-black uppercase tracking-widest ${theme.textMuted}`}>
                  {group.label}
                </div>
                {group.items.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  const highlightPending = tab.isPending && tab.count > 0 && !isActive;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full cursor-pointer select-none flex items-center justify-between px-3.5 py-2.5 rounded-xl border-2 font-bold text-sm text-left transition-all ${
                        isActive 
                          ? `bg-[#E11D48] text-white border-black ${theme.shadowSm} translate-x-1` 
                          : `${theme.cardBg} ${theme.textPrimary} border-transparent hover:border-[#E11D48]/50 hover:${theme.shadowSm}`
                      }`}
                    >
                      <div className="flex items-center gap-3 text-left">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="whitespace-nowrap text-left">{tab.label}</span>
                      </div>
                      {tab.badge && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded border font-extrabold shrink-0 ml-2 ${
                          isActive 
                            ? 'bg-white text-black border-black' 
                            : darkMode 
                              ? 'bg-[#2e1020] text-rose-200 border-[#E11D48]/40' 
                              : 'bg-[#FFFDF5] text-black border-black'
                        }`}>
                          {tab.badge}
                        </span>
                      )}
                      {tab.count !== undefined && (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-black shrink-0 ml-2 ${
                          isActive 
                            ? 'bg-white/20 text-white' 
                            : highlightPending
                              ? 'bg-[#FACC15] text-black border border-black'
                              : darkMode ? 'bg-[#311122] text-rose-300' : 'bg-neutral-200 text-neutral-800'
                        }`}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}

            <div className="pt-4 mt-4 border-t border-black/10 dark:border-white/10">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-black text-xs transition-all border-2 border-black bg-[#E11D48] text-white shadow-[3px_3px_0px_#000] hover:bg-[#881337] cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Logout</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Content Pane */}
        <main className="@container/admin flex-1 min-w-0 p-3 min-[420px]:p-4 sm:p-6 lg:p-8 max-w-7xl">
          {dataError && (
            <div role="alert" className="mb-4 rounded-xl border-2 border-amber-500 bg-amber-50 p-3 text-xs font-bold text-amber-950 dark:bg-amber-950/40 dark:text-amber-200">
              {dataError}
            </div>
          )}
          
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Header Title */}
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black font-arc-display uppercase tracking-tight">SuperAdmin Command Hub</h1>
                  <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>Real-time overview of clubs, events, payments, and student engagement.</p>
                </div>
                <div className="flex gap-2">
                  <button 
                    type="button"
                    onClick={() => setShowNewNoticeModal(true)}
                    className="flex items-center gap-2 bg-[#E11D48] text-white font-bold text-sm px-4 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] hover:opacity-95 transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Post Urgent Notice</span>
                  </button>
                </div>
              </div>

              {/* Real Metrics KPI Grid */}
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
                
                {/* 1. Razorpay Volume (Net Volume) */}
                <div className={`${darkMode ? 'bg-[#062419] border-emerald-500/50 shadow-[3px_3px_0_0_#10B981] sm:shadow-[4px_4px_0_0_#10B981]' : 'bg-[#ECFDF5] border-black shadow-[3px_3px_0_0_#059669] sm:shadow-[4px_4px_0_0_#059669]'} border-2 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] sm:text-xs font-black uppercase min-w-0 pr-1 leading-tight ${darkMode ? 'text-emerald-300' : 'text-emerald-800'}`}>Razorpay Volume</span>
                    <div className="p-1.5 sm:p-2 bg-emerald-500 text-white rounded-lg sm:rounded-xl border border-black shadow-[1px_1px_0_0_#000] shrink-0">
                      <CreditCard className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  </div>
                  <div className="my-2 sm:my-3">
                    <div className={`text-[clamp(1.15rem,2.2vw,1.75rem)] font-black font-arc-display leading-tight break-words ${darkMode ? 'text-white' : 'text-emerald-950'}`}>{paymentVolume.toLocaleString('en-IN')}</div>
                    <div className="text-[10px] sm:text-xs font-bold text-neutral-500 mt-0.5 sm:mt-1">Captured minus refunded</div>
                  </div>
                  <div className={`text-[10px] sm:text-xs font-semibold border-t pt-1.5 sm:pt-2 truncate ${darkMode ? 'border-emerald-700/50 text-emerald-200/80' : 'border-emerald-200 text-emerald-700'}`}>
                    Active Campus Gateway
                  </div>
                </div>

                {/* 2. Stored API Keys & Credentials */}
                <div className={`${darkMode ? 'bg-[#0c1b29] border-sky-500/50 shadow-[3px_3px_0_0_#0284C7] sm:shadow-[4px_4px_0_0_#0284C7]' : 'bg-[#F0F9FF] border-black shadow-[3px_3px_0_0_#0284C7] sm:shadow-[4px_4px_0_0_#0284C7]'} border-2 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] sm:text-xs font-black uppercase min-w-0 pr-1 leading-tight ${darkMode ? 'text-sky-300' : 'text-sky-800'}`}>Stored Secrets</span>
                    <div className="p-1.5 sm:p-2 bg-sky-500 text-white rounded-lg sm:rounded-xl border border-black shadow-[1px_1px_0_0_#000] shrink-0">
                      <Key className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  </div>
                  <div className="my-2 sm:my-3">
                    <div className={`text-[clamp(1.15rem,2.2vw,1.75rem)] font-black font-arc-display leading-tight break-words ${darkMode ? 'text-white' : 'text-sky-950'}`}>{apiKeysList.length} Keys</div>
                    <div className="text-[10px] sm:text-xs font-bold text-sky-600 dark:text-sky-400 mt-0.5 sm:mt-1 flex items-center gap-0.5">
                      <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> Superadmin only
                    </div>
                  </div>
                  <div className={`text-[10px] sm:text-xs font-semibold border-t pt-1.5 sm:pt-2 truncate ${darkMode ? 'border-sky-700/50 text-sky-200/80' : 'border-sky-200 text-sky-700'}`}>
                    Encrypted at rest
                  </div>
                </div>

                {/* 2. Registered Clubs */}
                <div className={`${darkMode ? 'bg-[#2b1900] border-amber-500/50 shadow-[3px_3px_0_0_#F59E0B] sm:shadow-[4px_4px_0_0_#F59E0B]' : 'bg-[#FFFBEB] border-black shadow-[3px_3px_0_0_#D97706] sm:shadow-[4px_4px_0_0_#D97706]'} border-2 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] sm:text-xs font-black uppercase min-w-0 pr-1 leading-tight ${darkMode ? 'text-amber-300' : 'text-amber-800'}`}>Active Clubs</span>
                    <div className="p-1.5 sm:p-2 bg-amber-500 text-black rounded-lg sm:rounded-xl border border-black shadow-[1px_1px_0_0_#000] shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  </div>
                  <div className="my-2 sm:my-3">
                    <div className={`text-[clamp(1.15rem,2.2vw,1.75rem)] font-black font-arc-display leading-tight break-words ${darkMode ? 'text-white' : 'text-amber-950'}`}>{clubs.length} Clubs</div>
                    <div className={`text-[10px] sm:text-xs font-bold mt-0.5 sm:mt-1 truncate ${darkMode ? 'text-amber-300' : 'text-amber-700'}`}>
                      Database records
                    </div>
                  </div>
                  <div className={`text-[10px] sm:text-xs font-semibold border-t pt-1.5 sm:pt-2 truncate ${darkMode ? 'border-amber-700/50 text-amber-200/80' : 'border-amber-200 text-amber-700'}`}>
                    Ownership records
                  </div>
                </div>

                {/* 3. Google Forms */}
                <div className={`${darkMode ? 'bg-[#0f172a] border-indigo-500/50 shadow-[3px_3px_0_0_#6366F1] sm:shadow-[4px_4px_0_0_#6366F1]' : 'bg-[#EEF2FF] border-black shadow-[3px_3px_0_0_#4F46E5] sm:shadow-[4px_4px_0_0_#4F46E5]'} border-2 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] sm:text-xs font-black uppercase min-w-0 pr-1 leading-tight ${darkMode ? 'text-indigo-300' : 'text-indigo-800'}`}>Google Forms</span>
                    <div className="p-1.5 sm:p-2 bg-indigo-600 text-white rounded-lg sm:rounded-xl border border-black shadow-[1px_1px_0_0_#000] shrink-0">
                      <FileSpreadsheet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  </div>
                  <div className="my-2 sm:my-3">
                    <div className={`text-[clamp(1.15rem,2.2vw,1.75rem)] font-black font-arc-display leading-tight break-words ${darkMode ? 'text-white' : 'text-neutral-900'}`}>{formsList.length} Active</div>
                    <div className={`text-[10px] sm:text-xs font-bold mt-0.5 sm:mt-1 ${darkMode ? 'text-indigo-300' : 'text-indigo-700'}`}>Recruitment & Stalls</div>
                  </div>
                  <div className={`text-[10px] sm:text-xs font-semibold border-t pt-1.5 sm:pt-2 truncate ${darkMode ? 'border-indigo-700/50 text-indigo-200/80' : 'border-indigo-200 text-indigo-700'}`}>
                    Linked form URLs
                  </div>
                </div>

                {/* 4. Live Campus Notices */}
                <div className={`${darkMode ? 'bg-[#290812] border-rose-500/50 shadow-[3px_3px_0_0_#F43F5E] sm:shadow-[4px_4px_0_0_#F43F5E]' : 'bg-[#FFF1F2] border-black shadow-[3px_3px_0_0_#E11D48] sm:shadow-[4px_4px_0_0_#E11D48]'} border-2 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] sm:text-xs font-black uppercase min-w-0 pr-1 leading-tight ${darkMode ? 'text-rose-300' : 'text-rose-800'}`}>Campus Notices</span>
                    <div className="p-1.5 sm:p-2 bg-[#E11D48] text-white rounded-lg sm:rounded-xl border border-black shadow-[1px_1px_0_0_#000] shrink-0">
                      <BellRing className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  </div>
                  <div className="my-2 sm:my-3">
                    <div className={`text-[clamp(1.15rem,2.2vw,1.75rem)] font-black font-arc-display leading-tight break-words ${darkMode ? 'text-white' : 'text-rose-950'}`}>{notices.length} Broadcasts</div>
                    <div className={`text-[10px] sm:text-xs font-bold mt-0.5 sm:mt-1 truncate ${darkMode ? 'text-rose-300' : 'text-rose-700'}`}>
                      Synced to /notices
                    </div>
                  </div>
                  <div className={`text-[10px] sm:text-xs font-semibold border-t pt-1.5 sm:pt-2 truncate ${darkMode ? 'border-rose-700/50 text-rose-200/80' : 'border-rose-200 text-rose-700'}`}>
                    Live website circulars
                  </div>
                </div>

              </div>

              {/* Desktop Side-by-Side: Instagram Post Performance & Scraper Velocity (Left) + Google Forms (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Instagram Live Post Analytics & Reach Velocity (7 Cols on desktop) */}
                <div className={`lg:col-span-7 border-2 ${theme.border} ${theme.cardBg} p-5 sm:p-6 rounded-2xl ${theme.shadow} flex flex-col justify-between`}>
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-pink-500 via-rose-500 to-amber-500 text-white px-2 py-0.5 rounded border border-black shadow-[1px_1px_0_0_#000]">
                            SAVED POSTS
                          </span>
                          <span className="text-[10px] font-mono text-emerald-600 font-bold flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-neutral-400" /> Saved Posts
                          </span>
                        </div>
                        <h2 className="text-base sm:text-lg font-black font-arc-display flex items-center gap-2 mt-1">
                          <Share2 className="w-5 h-5 text-[#E11D48]" />
                          Saved Instagram Posts
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSyncInstagramPosts}
                          disabled={isSyncingPosts}
                          className="bg-[#E11D48] text-white text-[11px] font-black px-3 py-1.5 rounded-xl border-2 border-black shadow-[2px_2px_0_0_#000] hover:bg-[#881337] transition-all flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isSyncingPosts ? 'animate-spin' : ''}`} />
                          <span>{isSyncingPosts ? 'Refreshing...' : 'Refresh Posts'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Posts Cards Grid with Date, Views, Likes, Shares */}
                    <div className="space-y-3 my-2">
                      {instagramPosts.length === 0 && <p className={`text-sm ${theme.muted} py-6 text-center`}>No saved Instagram posts yet. Publish an image from Social Hub.</p>}
                      {instagramPosts.map((post, idx) => (
                        <div 
                          key={post.id || idx}
                          className={`p-3 rounded-xl border-2 ${theme.border} ${theme.subCardBg} ${theme.shadowSm} flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:translate-x-0.5 transition-transform`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border border-black bg-black text-white">
                                {post.date_posted}
                              </span>
                              <span className="text-[11px] font-mono text-neutral-600 truncate">
                                {post.id}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-neutral-900 line-clamp-1">
                              {post.caption}
                            </p>
                          </div>

                          {/* Stats Badges: Views, Likes, Shares */}
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <div className="flex items-center gap-1 bg-sky-50 text-sky-800 border border-sky-300 px-2 py-1 rounded-lg text-xs font-black" title="Total Views">
                              <Eye className="w-3.5 h-3.5" />
                              <span>{Number(post.views).toLocaleString()}</span>
                            </div>
                            <div className="flex items-center gap-1 bg-rose-50 text-rose-800 border border-rose-300 px-2 py-1 rounded-lg text-xs font-black" title="Total Likes">
                              <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                              <span>{Number(post.likes).toLocaleString()}</span>
                            </div>
                            <div className="flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-300 px-2 py-1 rounded-lg text-xs font-black" title="Total Shares">
                              <Share className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{Number(post.shares).toLocaleString()}</span>
                            </div>
                            {post.permalink && (
                              <a
                                href={post.permalink}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg border-2 border-black bg-[#E11D48] text-white hover:bg-[#881337] transition-colors shadow-[1px_1px_0_0_#000]"
                                title="View Post on Instagram"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Aggregated Totals Footer */}
                  <div className="grid grid-cols-3 gap-2 pt-4 border-t border-black/10 dark:border-white/10 text-center">
                    <div className={`p-2 rounded-xl border ${theme.border} ${theme.subCardBg}`}>
                      <div className="text-sm sm:text-base font-black font-arc-display text-sky-600">
                        {instagramPosts.reduce((acc, p) => acc + (p.views || 0), 0).toLocaleString()}
                      </div>
                      <div className={`text-[9px] font-bold ${theme.textMuted} uppercase`}>Total Views</div>
                    </div>
                    <div className={`p-2 rounded-xl border ${theme.border} ${theme.subCardBg}`}>
                      <div className="text-sm sm:text-base font-black font-arc-display text-rose-600">
                        {instagramPosts.reduce((acc, p) => acc + (p.likes || 0), 0).toLocaleString()}
                      </div>
                      <div className={`text-[9px] font-bold ${theme.textMuted} uppercase`}>Total Likes</div>
                    </div>
                    <div className={`p-2 rounded-xl border ${theme.border} ${theme.subCardBg}`}>
                      <div className="text-sm sm:text-base font-black font-arc-display text-emerald-600">
                        {instagramPosts.reduce((acc, p) => acc + (p.shares || 0), 0).toLocaleString()}
                      </div>
                      <div className={`text-[9px] font-bold ${theme.textMuted} uppercase`}>Total Shares</div>
                    </div>
                  </div>
                </div>

                {/* Connected Google Forms Card (5 Cols on desktop - Right Beside Weekly Chart) */}
                <div className={`lg:col-span-5 ${theme.cardBg} border-2 ${theme.border} rounded-2xl p-5 sm:p-6 ${theme.shadow} flex flex-col justify-between`}>
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-base sm:text-lg font-black font-arc-display flex items-center gap-2">
                        <FileSpreadsheet className="w-5 h-5 text-[#E11D48]" />
                        Active Google Forms
                      </h2>
                      <button 
                        type="button"
                        onClick={() => setActiveTab('forms')}
                        className="text-xs font-bold text-[#E11D48] hover:underline"
                      >
                        All Forms →
                      </button>
                    </div>

                    {formsList.length === 0 ? (
                      <div className={`border-2 border-dashed ${theme.itemBorder} rounded-xl p-6 text-center my-2`}>
                        <FileSpreadsheet className="w-7 h-7 text-neutral-400 mx-auto mb-1.5" />
                        <p className={`text-xs ${theme.textMuted} font-bold`}>No Google Forms registered yet.</p>
                        <button
                          type="button"
                          onClick={() => { setActiveTab('forms'); setShowCreateFormModal(true); }}
                          className="mt-2.5 bg-[#E11D48] text-white text-xs font-bold px-3 py-1.5 rounded-xl border border-black shadow-[2px_2px_0_0_#000]"
                        >
                          + Link Google Form
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5 my-2">
                        {formsList.slice(0, 3).map((f) => (
                          <div key={f.id} className={`border-2 ${theme.border} rounded-xl p-3 ${theme.subCardBg} flex items-center justify-between gap-2 ${theme.shadowSm}`}>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-extrabold text-xs truncate">{f.title}</span>
                                <span className={`text-[10px] ${darkMode ? 'bg-[#311122] text-rose-200 border-[#E11D48]/40' : 'bg-neutral-200 text-black border-black'} font-bold px-1.5 py-0.2 rounded border shrink-0`}>
                                  {f.category}
                                </span>
                              </div>
                              <div className={`text-[11px] ${theme.textMuted} font-mono mt-0.5 truncate`}>{f.google_form_url}</div>
                            </div>
                            <a
                              href={f.google_form_url}
                              target="_blank"
                              rel="noreferrer"
                              className={`text-xs font-bold ${theme.buttonOutline} border-2 p-1.5 rounded-lg ${theme.shadowSm} shrink-0 hover:bg-[#E11D48] hover:text-white transition-colors`}
                              title="Open Live Form"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between">
                    <span className={`text-[11px] ${theme.textMuted} font-bold`}>{formsList.length} Active Forms</span>
                    <button
                      type="button"
                      onClick={() => setShowCreateFormModal(true)}
                      className="text-xs font-black text-[#E11D48] hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Link New Form</span>
                    </button>
                  </div>
                </div>

              </div>

              {/* Social Publishing Shortcut */}
              <button
                type="button"
                onClick={() => setActiveTab('socials')}
                className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-6 ${theme.shadow} flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left`}
              >
                <div className="flex items-start gap-4 min-w-0">
                  <span className="w-12 h-12 shrink-0 rounded-xl bg-[#E11D48] text-white border-2 border-black flex items-center justify-center"><Share2 className="w-5 h-5" /></span>
                  <div className="min-w-0">
                    <h2 className="text-lg font-black font-arc-display">Create a social broadcast</h2>
                    <p className={`text-sm ${theme.textMuted} mt-1`}>Publish to X, Threads, LinkedIn, and Reddit together, or create a separate Instagram image post.</p>
                  </div>
                </div>
                <span className="shrink-0 inline-flex items-center gap-2 text-sm font-black text-[#E11D48]">Open Social Hub <ArrowUpRight className="w-4 h-4" /></span>
              </button>
            </div>
          )}

          {/* TAB 2: SOCIAL MEDIA HUB */}
          {activeTab === 'submissions' && (
            <section className="space-y-5">
              <div className={`rounded-2xl border-2 ${theme.border} ${theme.cardBg} p-5 ${theme.shadow}`}>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className={`text-xl font-black tracking-tight ${theme.textPrimary}`}>Profile & Club Submissions</h2>
                    <p className={`text-xs font-medium ${theme.textMuted} mt-0.5`}>
                      Requests submitted from Afterclass Verify &amp; Submit (Supabase <code>profile_submissions</code>).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isRefreshingSubmissions}
                      onClick={async () => {
                        setIsRefreshingSubmissions(true);
                        try {
                          const data = await requestJson('/api/v1/admin/submissions');
                          setProfileSubmissions(data.submissions || []);
                          setSubmissionsError(data.error || data.note || '');
                        } catch (err) {
                          setSubmissionsError(err.message || 'Could not refresh submissions.');
                        } finally {
                          setIsRefreshingSubmissions(false);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg border-2 text-xs font-black uppercase tracking-wider cursor-pointer transition-all inline-flex items-center gap-1.5 ${theme.cardBg} ${theme.textPrimary} ${theme.border} disabled:opacity-50`}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingSubmissions ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                    {['all', 'pending', 'approved', 'rejected'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSubmissionsFilter(st)}
                        className={`px-3 py-1.5 rounded-lg border-2 text-xs font-black uppercase tracking-wider cursor-pointer transition-all ${
                          submissionsFilter === st
                            ? 'bg-[#E11D48] text-white border-black'
                            : `${theme.cardBg} ${theme.textPrimary} ${theme.border}`
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {submissionsError && (
                  <div role="alert" className="mb-4 rounded-xl border-2 border-rose-500 bg-rose-50 p-3 text-xs font-bold text-rose-900">
                    Submissions error: {submissionsError}
                  </div>
                )}

                {profileSubmissions.filter((s) => submissionsFilter === 'all' || s.status === submissionsFilter).length === 0 ? (
                  <div className={`rounded-xl border-2 border-dashed ${theme.border} p-8 text-center text-sm ${theme.textMuted}`}>
                    No {submissionsFilter === 'all' ? '' : submissionsFilter + ' '}submissions yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {profileSubmissions
                      .filter((s) => submissionsFilter === 'all' || s.status === submissionsFilter)
                      .filter((s) => matchesSearch(`${s.name} ${s.organization} ${s.role} ${s.category} ${s.profile_type}`, searchQuery))
                      .map((sub) => (
                        <div
                          key={sub.id}
                          className={`rounded-xl border-2 ${theme.border} ${theme.cardBg} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`font-black text-base ${theme.textPrimary}`}>{sub.organization || sub.name}</span>
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border border-black bg-[#FEF08A] text-[#881337]">
                                {sub.profile_type || 'leader'}
                              </span>
                              <span
                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border border-black ${
                                  sub.status === 'approved'
                                    ? 'bg-emerald-200 text-emerald-950'
                                    : sub.status === 'rejected'
                                    ? 'bg-rose-200 text-rose-950'
                                    : 'bg-amber-100 text-amber-950'
                                }`}
                              >
                                {sub.status || 'pending'}
                              </span>
                            </div>
                            <p className={`text-xs font-semibold ${theme.textMuted}`}>
                              {sub.name} {sub.role ? `· ${sub.role}` : ''} {sub.category ? `· ${sub.category}` : ''}
                            </p>
                            {sub.tagline && (
                              <p className={`text-xs italic ${theme.textMuted}`}>&ldquo;{sub.tagline}&rdquo;</p>
                            )}
                            {sub.description && (
                              <p className={`text-xs ${theme.textPrimary} leading-relaxed`}>{sub.description}</p>
                            )}
                            {(sub.open_roles || sub.members_count != null || sub.avatar || sub.whatsapp_group) && (
                              <div className={`flex flex-wrap gap-3 text-[11px] font-semibold ${theme.textMuted}`}>
                                {sub.avatar && <span>Icon: {sub.avatar}</span>}
                                {sub.open_roles && <span>Recruiting: {sub.open_roles}</span>}
                                {sub.members_count != null && <span>Members: {sub.members_count}</span>}
                                {sub.whatsapp_group && (
                                  <a href={sub.whatsapp_group} target="_blank" rel="noopener noreferrer" className="text-emerald-700 underline">
                                    WA Group
                                  </a>
                                )}
                              </div>
                            )}
                            {(sub.event_date || sub.event_time || sub.event_venue || sub.event_badge) && (
                              <div className={`flex flex-wrap gap-3 text-[11px] font-semibold ${theme.textMuted}`}>
                                {sub.event_badge && <span>Badge: {sub.event_badge}</span>}
                                {sub.event_date && <span>Date: {sub.event_date}</span>}
                                {sub.event_time && <span>Time: {sub.event_time}</span>}
                                {sub.event_venue && <span>Venue: {sub.event_venue}</span>}
                              </div>
                            )}
                            {sub.price_range && (
                              <p className={`text-[11px] font-bold ${theme.textMuted}`}>Price Range: {sub.price_range}</p>
                            )}
                            {sub.website_url && (
                              <a href={sub.website_url} target="_blank" rel="noopener noreferrer" className="inline-block text-[11px] font-bold text-[#E11D48] underline break-all">
                                {sub.website_url}
                              </a>
                            )}
                            {(sub.cover_image_url || sub.logo_url) && (
                              <div className="flex flex-wrap items-center gap-3 pt-1.5">
                                {sub.cover_image_url && (
                                  <img
                                    src={sub.cover_image_url}
                                    alt={`${sub.organization || sub.name} cover`}
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                    className="w-36 aspect-video rounded-lg object-cover border-2 border-black"
                                  />
                                )}
                                {sub.logo_url && (
                                  <img
                                    src={sub.logo_url}
                                    alt={`${sub.organization || sub.name} logo`}
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                    className="w-12 h-12 rounded-full object-cover border-2 border-black"
                                  />
                                )}
                              </div>
                            )}
                            <div className={`flex flex-wrap gap-3 text-[11px] font-semibold ${theme.textMuted}`}>
                              {sub.whatsapp && <span>WhatsApp: {sub.whatsapp}</span>}
                              {sub.email && <span>Email: {sub.email}</span>}
                              {sub.instagram && <span>IG: {sub.instagram}</span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {sub.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await requestJson(`/api/v1/admin/submissions/${sub.id}`, {
                                      method: 'PATCH',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ status: 'approved' }),
                                    });
                                    setProfileSubmissions((prev) =>
                                      prev.map((item) => (item.id === sub.id ? { ...item, status: 'approved' } : item))
                                    );
                                    if (String(sub.profile_type || '').toLowerCase() === 'dhanda') {
                                      requestJson('/api/v1/admin/dhanda/businesses')
                                        .then((res) => setDhandaBusinesses(res.data || []))
                                        .catch(() => {});
                                    }
                                    showToast(`Approved ${sub.organization || sub.name}`);
                                  } catch (err) {
                                    showToast(err.message || 'Could not approve submission.');
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-black text-xs font-black uppercase cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {sub.status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await requestJson(`/api/v1/admin/submissions/${sub.id}`, {
                                      method: 'PATCH',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ status: 'rejected' }),
                                    });
                                    setProfileSubmissions((prev) =>
                                      prev.map((item) => (item.id === sub.id ? { ...item, status: 'rejected' } : item))
                                    );
                                    showToast(`Rejected ${sub.organization || sub.name}`);
                                  } catch (err) {
                                    showToast(err.message || 'Could not reject submission.');
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white border-2 border-black text-xs font-black uppercase cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(`Permanently delete "${sub.organization || sub.name}" from Supabase?`)) return;
                                try {
                                  await requestJson(`/api/v1/admin/submissions/${sub.id}`, { method: 'DELETE' });
                                  setProfileSubmissions((prev) => prev.filter((item) => item.id !== sub.id));
                                  showToast(`Deleted ${sub.organization || sub.name}`);
                                } catch (err) {
                                  showToast(err.message || 'Could not delete submission.');
                                }
                              }}
                              className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border-2 border-black cursor-pointer"
                              aria-label="Delete submission"
                              title="Delete from Supabase"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === 'dhanda' && (
            <section className="space-y-6">
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <div>
                  <h1 className="text-2xl font-black font-arc-display uppercase">Dhanda Listings</h1>
                  <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>
                    Preview every submitted student business exactly as it appears on Afterclass.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isRefreshingSubmissions}
                    onClick={async () => {
                      setIsRefreshingSubmissions(true);
                      try {
                        const data = await requestJson('/api/v1/admin/submissions');
                        setProfileSubmissions(data.submissions || []);
                        setSubmissionsError(data.error || data.note || '');
                      } catch (err) {
                        setSubmissionsError(err.message || 'Could not refresh Dhanda submissions.');
                      } finally {
                        setIsRefreshingSubmissions(false);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg border-2 text-xs font-black uppercase tracking-wider cursor-pointer transition-all inline-flex items-center gap-1.5 ${theme.cardBg} ${theme.textPrimary} ${theme.border} disabled:opacity-50`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingSubmissions ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <div className={`text-xs font-bold border-2 ${theme.border} px-3 py-1.5 rounded-xl ${theme.subCardBg} ${theme.shadowSm}`}>
                    {profileSubmissions.filter((s) => (s.profile_type || '').toLowerCase() === 'dhanda').length} Dhanda Submissions
                  </div>
                </div>
              </div>

              {submissionsError && (
                <div role="alert" className="rounded-xl border-2 border-rose-500 bg-rose-50 p-3 text-xs font-bold text-rose-900">
                  Dhanda error: {submissionsError}
                </div>
              )}

              {profileSubmissions.filter((s) => (s.profile_type || '').toLowerCase() === 'dhanda').length === 0 ? (
                <div className={`rounded-xl border-2 border-dashed ${theme.border} ${theme.cardBg} p-8 text-center text-sm ${theme.textMuted}`}>
                  No Dhanda submissions yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10 items-start">
                  {profileSubmissions
                    .filter((s) => (s.profile_type || '').toLowerCase() === 'dhanda')
                    .filter((s) => matchesSearch(`${s.name} ${s.organization} ${s.category} ${s.description}`, searchQuery))
                    .map((sub) => (
                      <div key={sub.id} className="flex flex-col max-w-[320px] w-full mx-auto">
                        <div className="w-full">
                          <DhandaCard
                            business={{
                              id: sub.id,
                              name: sub.organization || sub.name || 'Campus Venture',
                              founder: sub.name || 'Amity Student',
                              businessType: sub.category || 'Student Venture',
                              category: sub.category || 'Student Business',
                              badge: sub.status === 'approved' ? 'VERIFIED' : (sub.status || 'PENDING').toUpperCase(),
                              icon: sub.avatar || '💼',
                              tagline: sub.description || sub.tagline || '',
                              description: sub.description || sub.tagline || '',
                              priceRange: sub.price_range || 'Contact',
                              instagram: sub.instagram || '',
                              website: sub.website_url || '',
                              phone: sub.whatsapp || '',
                              image: sub.cover_image_url || sub.logo_url || '',
                              logo: sub.logo_url || sub.cover_image_url || '',
                              verified: sub.status === 'approved',
                            }}
                          />
                        </div>
                        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-2 px-1">
                          <span
                            className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border border-black ${
                              sub.status === 'approved'
                                ? 'bg-emerald-200 text-emerald-950'
                                : sub.status === 'rejected'
                                ? 'bg-rose-200 text-rose-950'
                                : 'bg-amber-100 text-amber-950'
                            }`}
                          >
                            {sub.status || 'pending'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {sub.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await requestJson(`/api/v1/admin/submissions/${sub.id}`, {
                                      method: 'PATCH',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ status: 'approved' }),
                                    });
                                    setProfileSubmissions((prev) =>
                                      prev.map((item) => (item.id === sub.id ? { ...item, status: 'approved' } : item))
                                    );
                                    showToast(`Approved ${sub.organization || sub.name}`);
                                  } catch (err) {
                                    showToast(err.message || 'Could not approve Dhanda.');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white border-2 border-black text-[11px] font-black uppercase cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {sub.status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await requestJson(`/api/v1/admin/submissions/${sub.id}`, {
                                      method: 'PATCH',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ status: 'rejected' }),
                                    });
                                    setProfileSubmissions((prev) =>
                                      prev.map((item) => (item.id === sub.id ? { ...item, status: 'rejected' } : item))
                                    );
                                    showToast(`Rejected ${sub.organization || sub.name}`);
                                  } catch (err) {
                                    showToast(err.message || 'Could not reject Dhanda.');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white border-2 border-black text-[11px] font-black uppercase cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(`Permanently delete "${sub.organization || sub.name}" from Supabase?`)) return;
                                try {
                                  await requestJson(`/api/v1/admin/submissions/${sub.id}`, { method: 'DELETE' });
                                  setProfileSubmissions((prev) => prev.filter((item) => item.id !== sub.id));
                                  showToast(`Deleted ${sub.organization || sub.name}`);
                                } catch (err) {
                                  showToast(err.message || 'Could not delete Dhanda.');
                                }
                              }}
                              className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border-2 border-black cursor-pointer"
                              aria-label="Delete Dhanda"
                              title="Delete from Supabase"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'socials' && <SocialMediaHub darkMode={darkMode} />}

          {/* TAB 3: CLUBS & OWNERS MANAGEMENT */}
          {activeTab === 'clubs' && (
            <div className="space-y-6">
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <div>
                  <h1 className="text-2xl font-black font-arc-display uppercase">Club & Owner Administration</h1>
                  <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>Manage verified clubs, reassign student leads, and update recruiting statuses.</p>
                </div>
                <div className={`text-xs font-bold border-2 ${theme.border} px-3 py-1.5 rounded-xl ${theme.subCardBg} ${theme.shadowSm}`}>
                  {clubs.length} Registered Clubs
                </div>
              </div>

              {clubsError && (
                <div role="alert" className="rounded-xl border-2 border-amber-500 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-200">
                  Club database unavailable: {clubsError} Ownership transfers remain disabled until Supabase is reachable.
                </div>
              )}

              {!clubsError && clubs.length === 0 && (
                <div className={`rounded-xl border-2 border-dashed ${theme.border} ${theme.cardBg} p-8 text-center text-sm ${theme.textMuted}`}>
                  No clubs are registered in the connected database.
                </div>
              )}

              {query && filteredClubs.length === 0 && <p className={`text-sm ${theme.textMuted}`}>No clubs match this search.</p>}

              {submittedEvents.length === 0 ? (
                <div className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-8 text-center text-sm ${theme.textMuted}`}>
                  No club event submissions yet. Events submitted from the Club Leader Portal will appear here for approval.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-black font-arc-display uppercase">
                      Club Submissions ({submittedEvents.length})
                    </h2>
                    <span className="text-xs font-bold opacity-70">
                      Approve pending events to publish them live on the website
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {submittedEvents.map((ev) => (
                      <div key={ev.id} className="space-y-3">
                        <MainEventCard event={ev} />
                        <div className="flex items-center gap-2.5 max-w-[400px] mx-auto px-1">
                          <span className={`px-3 py-1.5 rounded-xl border-2 border-black text-[11px] font-black uppercase inline-flex items-center gap-1.5 ${ev.status === 'approved' ? 'bg-emerald-500 text-white' : ev.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-900'}`}>
                            {ev.status === 'approved' ? <><CheckCircle2 size={14} /> Live</> : ev.status === 'rejected' ? <><AlertCircle size={14} /> Rejected</> : <><Clock size={14} /> Pending</>}
                          </span>
                          <button type="button" onClick={() => setEditEvent({ id: ev.id, title: ev.title || '', description: ev.description || '', organizer: ev.organizer || '', date: ev.date || '', time: ev.time || '', location: ev.location || '', redirectUrl: ev.redirectUrl || '', image: ev.image || '', badge: ev.badge || 'CAMPUS EVENT', accentColor: ev.accentColor || '#E11D48' })} className="rounded-lg border-2 border-black px-3 py-2 text-xs font-black">Edit</button>
                          {ev.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={pendingAction === `approve:${ev.id}`}
                              onClick={() => approveSubmittedEvent(ev.id)}
                              className="flex-1 py-2 px-3 rounded-xl border-2 border-black bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-black shadow-[2px_2px_0px_#000] cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <CheckCircle2 size={14} />
                              {pendingAction === `approve:${ev.id}` ? 'Approving...' : 'Approve & Go Live'}
                            </button>
                          )}
                          {ev.status !== 'approved' && <button type="button" onClick={async () => { if (await approveSubmittedEvent(ev.id)) setSocialDraftEvent(ev); }} className="rounded-xl border-2 border-black bg-[#7E22CE] px-3 py-2 text-xs font-black text-white">Approve & Broadcast to Socials</button>}
                          {ev.status !== 'approved' && <button type="button" onClick={() => { setRejectingEvent(ev); setRejectReason('Needs updates before publishing.'); }} className="rounded-xl border-2 border-black bg-amber-300 px-3 py-2 text-xs font-black text-black">Reject</button>}
                          <button
                            type="button"
                            disabled={pendingAction === `delete-evt:${ev.id}`}
                            onClick={() => deleteSubmittedEvent(ev.id)}
                            aria-label="Delete event"
                            title="Delete event"
                            className="ml-auto w-9 h-9 rounded-full border-2 border-black bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-[2px_2px_0px_#000] cursor-pointer flex items-center justify-center shrink-0 transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                        {ev.status === 'rejected' && ev.rejectionReason && <p className="max-w-[400px] mx-auto text-xs font-bold text-red-700">Feedback: {ev.rejectionReason}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3 CARDS PER ROW - 2 columns on mobile */}
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
                {filteredClubs.map((club) => (
                  <div key={club.id} className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl overflow-hidden ${theme.shadow} flex flex-col justify-between`}>
                    <div>
                      {/* Banner / Header */}
                      <div className="h-28 bg-[#881337] relative overflow-hidden border-b-2 border-black">
                        {club.image && (
                          <img src={club.image} alt={club.name} className="w-full h-full object-cover opacity-80" />
                        )}
                        <span className={`absolute top-3 right-3 text-[10px] font-black uppercase ${darkMode ? 'bg-[#180a11] text-rose-200 border-[#E11D48]/40' : 'bg-[#FFFDF5] text-black border-black'} px-2 py-0.5 rounded border ${theme.shadowSm}`}>
                          {club.category}
                        </span>
                      </div>

                      {/* Info Body */}
                      <div className="p-4 space-y-3">
                        <div className="flex items-center gap-2">
                          <h3 className="font-extrabold text-base leading-tight">{club.name}</h3>
                          {club.verified && (
                            <CheckCircle2 className="w-4 h-4 text-[#E11D48] shrink-0" />
                          )}
                        </div>

                        <p className={`text-xs ${theme.textMuted} font-medium line-clamp-2`}>
                          {club.tagline || club.description}
                        </p>

                        {/* Owner Badge */}
                        <div className={`${theme.subCardBg} border-2 ${theme.border} rounded-xl p-2.5 text-xs`}>
                          <div className={`text-[10px] font-black uppercase ${theme.textMuted}`}>Club Lead & Owner</div>
                          <div className="font-bold mt-0.5 min-w-0 break-words">{club.lead || 'No lead assigned'}</div>
                          <div className={`text-[11px] ${theme.textMuted} font-medium break-all`}>{club.leadEmail || 'No email assigned'}</div>
                        </div>

                        <div className="flex items-center justify-between text-xs font-semibold pt-1">
                          <span className={theme.textMuted}>Recruitment:</span>
                          <span className={`px-2 py-0.5 rounded border font-bold ${
                            darkMode 
                              ? 'text-emerald-300 bg-emerald-950/60 border-emerald-600' 
                              : 'text-emerald-700 bg-emerald-50 border-emerald-300'
                          }`}>
                            {club.recruitmentStatus || 'Not set'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className={`p-4 border-t-2 ${theme.border} ${theme.subCardBg} flex flex-wrap gap-2`}>
                      <button 
                        type="button"
                        onClick={() => setSelectedClub(club)}
                        className={`w-full bg-[#E11D48] text-white text-xs font-black py-2 rounded-xl border-2 border-black ${theme.shadowSm} hover:bg-[#881337] transition-all`}
                      >
                        Manage & Transfer Owner
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: EVENTS MANAGEMENT */}
          {activeTab === 'manage-admins' && (
            <div className="space-y-8">
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <div>
                  <h1 className="text-2xl font-black font-arc-display uppercase">Manage Admins</h1>
                  <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>
                    Provision portal accounts and manage access from live backend records.
                  </p>
                </div>
                <button type="button" onClick={() => { setCreatedCredentials(null); setShowAccountModal(true); }} className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-black bg-[#E11D48] px-4 py-2.5 text-sm font-black text-white"><Plus size={16} /> Create account</button>
              </div>

              <section className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-5 space-y-4`}>
                <div><h2 className="text-lg font-black font-arc-display">Google Form Applications</h2><p className={`text-xs ${theme.textMuted}`}>Pending applications can be converted into portal accounts.</p></div>
                {onboardingApplications.filter((application) => application.status === 'pending').length === 0 ? <p className={`text-sm ${theme.textMuted}`}>No pending applications.</p> : <div className="grid gap-3 md:grid-cols-2">
                  {onboardingApplications.filter((application) => application.status === 'pending').map((application) => <article key={application.id} className={`${theme.subCardBg} rounded-xl border ${theme.border} p-4`}>
                    <p className="font-black">{application.clubOrBusinessName}</p><p className="text-xs text-[#E11D48]">{application.name} · {application.applicantType} · {application.email}</p><p className={`mt-1 text-xs ${theme.textMuted}`}>{application.category} {application.department ? `· ${application.department}` : ''}</p>
                    <button type="button" onClick={() => { const role = application.applicantType === 'club' ? 'club_lead' : 'dhanda_vendor'; setAccountForm({ role, username: application.email.split('@')[0], email: application.email, fullName: application.name, phone: application.phone || '', instagram: application.instagram || '', department: application.department || '', batch: application.batch || '', clubId: '', businessName: role === 'dhanda_vendor' ? application.clubOrBusinessName : '', category: application.category || '', website: application.website || '', applicationId: application.id }); setShowAccountModal(true); }} className="mt-3 rounded-lg border-2 border-black bg-black px-3 py-2 text-xs font-black text-white">Create account from application</button>
                  </article>)}
                </div>}
              </section>

              {showAccountModal && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Create portal account"><form onSubmit={createAdminAccount} className={`max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border-2 ${theme.border} ${theme.cardBg} p-5 sm:p-7 space-y-4`}>
                <div className="flex items-center justify-between"><h2 className="text-xl font-black">Create portal account</h2><button type="button" onClick={() => setShowAccountModal(false)} aria-label="Close" className="rounded-lg p-2"><X size={18} /></button></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-bold">Role<select value={accountForm.role} onChange={(e) => setAccountForm({ ...accountForm, role: e.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`}><option value="club_lead">Club Leader</option><option value="dhanda_vendor">Dhanda Owner</option></select></label>
                  <label className="text-xs font-bold">Username<input required minLength={3} value={accountForm.username} onChange={(e) => setAccountForm({ ...accountForm, username: e.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`} /></label>
                  <label className="text-xs font-bold">Full name<input required value={accountForm.fullName} onChange={(e) => setAccountForm({ ...accountForm, fullName: e.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`} /></label>
                  <label className="text-xs font-bold">Email<input required type="email" value={accountForm.email} onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`} /></label>
                  <label className="text-xs font-bold">Phone<input value={accountForm.phone} onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`} /></label>
                  <label className="text-xs font-bold">Club ID<input value={accountForm.clubId} onChange={(e) => setAccountForm({ ...accountForm, clubId: e.target.value })} placeholder="For club leader accounts" className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`} /></label>
                  {accountForm.role === 'dhanda_vendor' && <label className="text-xs font-bold">Business name<input required value={accountForm.businessName} onChange={(e) => setAccountForm({ ...accountForm, businessName: e.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`} /></label>}
                  {accountForm.role === 'dhanda_vendor' && <label className="text-xs font-bold">Category<input value={accountForm.category} onChange={(e) => setAccountForm({ ...accountForm, category: e.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`} /></label>}
                </div>
                <button className="w-full rounded-xl border-2 border-black bg-[#E11D48] py-3 text-sm font-black text-white">Create & generate temporary password</button>
              </form></div>}
              {createdCredentials && <section className="rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-5 text-emerald-950"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-black">Temporary credentials</h2><p className="mt-1 text-sm">{createdCredentials.account.username} · {createdCredentials.account.email}</p><p className="font-mono text-sm">Password: {createdCredentials.password}</p><p className="mt-2 text-xs">Copy and share this one-time password with the account owner.</p></div><button type="button" onClick={() => navigator.clipboard?.writeText(`Username: ${createdCredentials.account.username}\nPassword: ${createdCredentials.password}`)} className="rounded-lg border-2 border-emerald-800 px-3 py-2 text-xs font-black">Copy credentials</button></div></section>}

              {/* Section 1: Club Admins */}
              <div className="space-y-4">
                <h2 className="text-xl font-black font-arc-display flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#E11D48]" /> Club Admins ({clubAdmins.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {clubAdmins.map((adm) => (
                    <div key={adm.id} className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-5 ${theme.shadow} space-y-3`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-arc-display text-lg font-black">{adm.name}</h3>
                          <p className="text-xs font-bold text-[#E11D48]">{adm.club}</p>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border border-black ${adm.status === 'Active' ? 'bg-emerald-500 text-white' : 'bg-amber-300 text-black'}`}>
                          {adm.status}
                        </span>
                      </div>
                      <div className={`grid grid-cols-2 gap-2 text-xs ${theme.subCardBg} border border-black/15 rounded-xl p-3`}>
                        <div><span className="opacity-60 block text-[10px] uppercase font-black">Phone</span><span className="font-bold">{adm.phone}</span></div>
                        <div><span className="opacity-60 block text-[10px] uppercase font-black">Email</span><span className="font-bold truncate block">{adm.email}</span></div>
                        <div><span className="opacity-60 block text-[10px] uppercase font-black">Instagram</span><span className="font-bold">{adm.instagram}</span></div>
                        <div><span className="opacity-60 block text-[10px] uppercase font-black">Dept & Batch</span><span className="font-bold">{adm.department} · {adm.batch}</span></div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a href={`tel:${adm.phone.replace(/[^0-9+]/g, '')}`} className="px-3 py-1.5 rounded-xl border-2 border-black bg-white text-black text-xs font-black">Call</a>
                        <a href={`https://wa.me/${adm.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-xl border-2 border-black bg-emerald-600 text-white text-xs font-black">WhatsApp</a>
                        <button
                          type="button"
                          onClick={() => setPortalAccountStatus(adm)}
                          className="ml-auto px-3 py-1.5 rounded-xl border-2 border-black bg-[#E11D48] text-white text-xs font-black cursor-pointer"
                        >
                          {adm.status === 'Active' ? 'Pause Access' : 'Activate'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 2: Dhanda Admins */}
              <div className="space-y-4">
                <h2 className="text-xl font-black font-arc-display flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-[#E11D48]" /> Dhanda Admins ({dhandaAdmins.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {dhandaAdmins.map((adm) => (
                    <div key={adm.id} className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-5 ${theme.shadow} space-y-3`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-arc-display text-lg font-black">{adm.name}</h3>
                          <p className="text-xs font-bold text-[#E11D48]">{adm.business} · {adm.category}</p>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border border-black ${adm.status === 'Active' ? 'bg-emerald-500 text-white' : 'bg-amber-300 text-black'}`}>
                          {adm.status}
                        </span>
                      </div>
                      <div className={`grid grid-cols-2 gap-2 text-xs ${theme.subCardBg} border border-black/15 rounded-xl p-3`}>
                        <div><span className="opacity-60 block text-[10px] uppercase font-black">Phone</span><span className="font-bold">{adm.phone}</span></div>
                        <div><span className="opacity-60 block text-[10px] uppercase font-black">Email</span><span className="font-bold truncate block">{adm.email}</span></div>
                        <div><span className="opacity-60 block text-[10px] uppercase font-black">Instagram</span><span className="font-bold">{adm.instagram}</span></div>
                        <div><span className="opacity-60 block text-[10px] uppercase font-black">Website</span><span className="font-bold truncate block">{adm.website || '—'}</span></div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a href={`tel:${adm.phone.replace(/[^0-9+]/g, '')}`} className="px-3 py-1.5 rounded-xl border-2 border-black bg-white text-black text-xs font-black">Call</a>
                        <a href={`https://wa.me/${adm.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-xl border-2 border-black bg-emerald-600 text-white text-xs font-black">WhatsApp</a>
                        <button
                          type="button"
                          onClick={() => setPortalAccountStatus(adm)}
                          className="ml-auto px-3 py-1.5 rounded-xl border-2 border-black bg-[#E11D48] text-white text-xs font-black cursor-pointer"
                        >
                          {adm.status === 'Active' ? 'Approve / Activate' : 'Activate'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <section className="space-y-4">
                <div><h2 className="text-xl font-black font-arc-display">Dhanda Stores</h2><p className={`text-xs ${theme.textMuted}`}>Moderate public storefronts and grant promotional placements.</p></div>
                {dhandaBusinesses.length === 0 ? <div className={`${theme.cardBg} rounded-2xl border-2 ${theme.border} p-6 text-sm ${theme.textMuted}`}>No Dhanda storefronts were returned by the backend.</div> : <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {dhandaBusinesses.map((business) => <article key={business.id} className={`${theme.cardBg} rounded-2xl border-2 ${theme.border} p-4 space-y-3`}>
                    <DhandaCard business={business} />
                    {(() => { const promotion = dhandaPromotions.find((item) => item.businessId === business.id); return <div className="flex items-center justify-between gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${business.status === 'active' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>{business.status || 'active'}</span><span className="text-xs font-bold">{promotion ? `${promotion.badge || promotion.tier} · active` : 'No active promotion'}</span></div>; })()}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => updateDhandaBusiness(business, { status: business.status === 'paused' ? 'active' : 'paused' })} className="rounded-lg border-2 border-black bg-black px-3 py-2 text-xs font-black text-white">{business.status === 'paused' ? 'Keep Live' : 'Pause Store'}</button>
                      <button type="button" onClick={() => setEditingBusiness({ ...business })} className="rounded-lg border-2 border-black px-3 py-2 text-xs font-black">Edit Store</button>
                      <button type="button" onClick={() => grantStorePromotion(business)} className="rounded-lg border-2 border-black bg-[#E11D48] px-3 py-2 text-xs font-black text-white">Grant Promo</button>
                    </div>
                  </article>)}
                </div>}
              </section>

              {editingBusiness && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Edit Dhanda store"><form onSubmit={(event) => { event.preventDefault(); updateDhandaBusiness(editingBusiness, { businessName: editingBusiness.name, category: editingBusiness.category, description: editingBusiness.description, founder: editingBusiness.founder, instagram: editingBusiness.instagram, phone: editingBusiness.phone, whatsapp: editingBusiness.whatsapp, email: editingBusiness.email, website: editingBusiness.website, logoUrl: editingBusiness.logoUrl ?? editingBusiness.logo ?? '', imageUrl: editingBusiness.imageUrl ?? editingBusiness.image ?? '' }); }} className={`max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border-2 ${theme.border} ${theme.cardBg} p-5 space-y-3`}>
                <div className="flex items-center justify-between"><h2 className="text-xl font-black">Edit Dhanda Store</h2><button type="button" onClick={() => setEditingBusiness(null)} aria-label="Close" className="p-2"><X size={18} /></button></div>
                {[['name', 'Business name'], ['category', 'Category'], ['description', 'Description'], ['founder', 'Founder'], ['instagram', 'Instagram'], ['phone', 'Phone'], ['whatsapp', 'WhatsApp'], ['email', 'Email'], ['website', 'Website']].map(([key, label]) => <label key={key} className="block text-xs font-bold">{label}<input value={editingBusiness[key] || ''} onChange={(event) => setEditingBusiness({ ...editingBusiness, [key]: event.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`} /></label>)}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold">Cover Image URL<input value={editingBusiness.imageUrl ?? editingBusiness.image ?? ''} onChange={(event) => setEditingBusiness({ ...editingBusiness, imageUrl: event.target.value, image: event.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-xs ${theme.inputBg}`} placeholder="https://..." /></label>
                    <label className="inline-flex items-center gap-1.5 rounded-lg border-2 border-black px-2.5 py-1.5 text-[11px] font-black cursor-pointer">
                      <span>Upload Cover</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { const url = await uploadImage(file, 'dhanda', { apiFetch, businessId: editingBusiness.id }); setEditingBusiness((prev) => ({ ...prev, imageUrl: url, image: url })); showToast('Cover image uploaded.'); } catch (err) { showToast(err.message || 'Cover upload failed.'); } }} />
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold">Circular Logo URL<input value={editingBusiness.logoUrl ?? editingBusiness.logo ?? ''} onChange={(event) => setEditingBusiness({ ...editingBusiness, logoUrl: event.target.value, logo: event.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-xs ${theme.inputBg}`} placeholder="https://..." /></label>
                    <label className="inline-flex items-center gap-1.5 rounded-lg border-2 border-black px-2.5 py-1.5 text-[11px] font-black cursor-pointer">
                      <span>Upload Logo</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { const url = await uploadImage(file, 'dhanda', { apiFetch, businessId: editingBusiness.id }); setEditingBusiness((prev) => ({ ...prev, logoUrl: url, logo: url })); showToast('Logo image uploaded.'); } catch (err) { showToast(err.message || 'Logo upload failed.'); } }} />
                    </label>
                  </div>
                </div>
                <button className="w-full rounded-xl border-2 border-black bg-[#E11D48] py-3 text-sm font-black text-white">Save store changes</button>
              </form></div>}
            </div>
          )}

          {activeTab === 'monitoring' && (
            <div className="space-y-6">
              <header className={`${theme.cardBg} rounded-2xl border-2 ${theme.border} p-5`}><h1 className="text-2xl font-black font-arc-display">Pilot & Monitoring</h1><p className={`mt-1 text-sm ${theme.textMuted}`}>Portal adoption, store health, activity, and pilot feedback.</p></header>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {Object.entries(monitoringOverview?.summary || {}).map(([label, value]) => <article key={label} className={`${theme.cardBg} rounded-xl border-2 ${theme.border} p-4`}><p className={`text-[10px] font-black uppercase ${theme.textMuted}`}>{label.replace(/([A-Z])/g, ' $1')}</p><p className="mt-2 text-2xl font-black">{value}</p></article>)}
              </div>
              <section className={`${theme.cardBg} rounded-2xl border-2 ${theme.border} p-5`}><h2 className="text-lg font-black">Club Pilot Scorecard</h2>
                {(monitoringOverview?.clubPilot || []).length === 0 ? <p className={`mt-3 text-sm ${theme.textMuted}`}>No club leader activity is available yet.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead><tr className="border-b"><th className="p-2">Club leader</th><th className="p-2">Last login</th><th className="p-2">Submitted</th><th className="p-2">Pending</th><th className="p-2">Approved</th><th className="p-2">Rejected</th><th className="p-2">Profile</th></tr></thead><tbody>{monitoringOverview.clubPilot.map((leader) => <tr key={leader.accountId} className="border-b border-black/10"><td className="p-2 font-bold">{leader.fullName || leader.username}</td><td className="p-2">{leader.lastLoginAt ? new Date(leader.lastLoginAt).toLocaleString() : 'Never'}</td><td className="p-2">{leader.eventsSubmitted}</td><td className="p-2">{leader.eventsPending}</td><td className="p-2">{leader.eventsApproved}</td><td className="p-2">{leader.eventsRejected}</td><td className="p-2">{leader.status}</td></tr>)}</tbody></table></div>}
              </section>
              <section className={`${theme.cardBg} rounded-2xl border-2 ${theme.border} p-5`}><h2 className="text-lg font-black">Dhanda Store Health</h2><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{(monitoringOverview?.businesses || []).map((business) => { const promotion = dhandaPromotions.find((item) => item.businessId === business.id); const endsAt = promotion?.endsAt ? new Date(promotion.endsAt) : null; return <article key={business.id} className={`${theme.subCardBg} rounded-xl border ${theme.border} p-3`}><p className="font-bold">{business.business_name}</p><p className={`mt-1 text-xs ${theme.textMuted}`}>{business.status} · Updated {business.updated_at ? new Date(business.updated_at).toLocaleDateString() : '—'}</p><p className="mt-1 text-xs font-bold">{endsAt ? `${promotion.tier} · ${Math.max(0, Math.ceil((endsAt.getTime() - Date.now()) / 86400000))} days left` : 'No active promotion'}</p></article>; })}</div></section>
              <section className={`${theme.cardBg} rounded-2xl border-2 ${theme.border} p-5`}><h2 className="text-lg font-black">Live Activity & Error Stream</h2><div className="mt-3 max-h-80 space-y-2 overflow-y-auto">{[...monitoringLogs.map((item) => ({ ...item, kind: 'activity' })), ...monitoringErrors.map((item) => ({ ...item, kind: 'error' }))].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 60).map((item) => <article key={`${item.kind}-${item.id}`} className={`${theme.subCardBg} flex flex-wrap items-center justify-between gap-2 rounded-lg border ${theme.border} p-3 text-xs`}><div><span className={`mr-2 rounded px-2 py-1 font-black uppercase ${item.kind === 'error' ? 'bg-red-100 text-red-800' : 'bg-sky-100 text-sky-900'}`}>{item.kind}</span><span className="font-bold">{item.action || item.error_type || item.message}</span><span className={`ml-2 ${theme.textMuted}`}>{item.username || item.role || 'system'} · {item.path}</span></div><span className={theme.textMuted}>{item.created_at ? new Date(item.created_at).toLocaleString() : ''}</span></article>)}{monitoringLogs.length + monitoringErrors.length === 0 && <p className={`text-sm ${theme.textMuted}`}>No telemetry entries recorded yet.</p>}</div></section>
              <section className={`${theme.cardBg} rounded-2xl border-2 ${theme.border} p-5`}><h2 className="text-lg font-black">Feedback Inbox</h2><div className="mt-3 space-y-3">{adminFeedback.length === 0 ? <p className={`text-sm ${theme.textMuted}`}>No pilot feedback yet.</p> : adminFeedback.map((item) => <article key={item.id} className={`${theme.subCardBg} rounded-xl border ${theme.border} p-4`}><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-black uppercase text-[#E11D48]">{item.category} · {item.status}</p><p className="mt-1 text-sm font-bold">{item.message}</p><p className={`mt-1 text-xs ${theme.textMuted}`}>{item.username || item.user_id} · {item.page_url || ''}</p></div><div className="flex gap-2">{['acknowledged', 'resolved'].map((status) => <button key={status} type="button" onClick={async () => { try { const result = await requestJson(`/api/v1/admin/feedback/${item.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) }); setAdminFeedback((items) => items.map((entry) => entry.id === item.id ? result.data : entry)); } catch (error) { showToast(error.message); } }} className="rounded-lg border border-black px-2.5 py-1.5 text-[10px] font-black uppercase">{status}</button>)}</div></div></article>)}</div></section>
            </div>
          )}

          {activeTab === 'events' && (
            <div className="space-y-6">
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <div>
                  <h1 className="text-2xl font-black font-arc-display uppercase">Campus Events Management</h1>
                  <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>Review live events, ticket sales, venue bookings, and featured banners.</p>
                </div>
                <div className={`text-xs font-bold border-2 ${theme.border} px-3 py-1.5 rounded-xl ${theme.subCardBg} ${theme.shadowSm}`}>
                  {events.length} Live & Upcoming Events
                </div>
              </div>

              {query && filteredEvents.length === 0 && <p className={`text-sm ${theme.textMuted}`}>No events match this search.</p>}

              {submittedEvents.length === 0 ? (
                <div className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-8 text-center text-sm ${theme.textMuted}`}>
                  No club event submissions yet. Events submitted from the Club Leader Portal will appear here for approval.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-black font-arc-display uppercase">
                      Club Submissions ({submittedEvents.length})
                    </h2>
                    <span className="text-xs font-bold opacity-70">
                      Approve pending events to publish them live on the website
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {submittedEvents.map((ev) => (
                      <div key={ev.id} className="space-y-3">
                        <MainEventCard event={ev} />
                        <div className="flex items-center gap-2.5 max-w-[400px] mx-auto px-1">
                          {ev.status === 'approved' ? (
                            <span className="px-3 py-1.5 rounded-xl border-2 border-black bg-emerald-500 text-white text-[11px] font-black uppercase inline-flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Live
                            </span>
                          ) : (
                            <span className="px-3 py-1.5 rounded-xl border-2 border-black bg-[#FFF1F2] text-[#E11D48] text-[11px] font-black uppercase inline-flex items-center gap-1.5">
                              <AlertCircle size={14} className="text-[#E11D48]" /> Pending
                            </span>
                          )}
                          {ev.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={pendingAction === `approve:${ev.id}`}
                              onClick={() => approveSubmittedEvent(ev.id)}
                              className="flex-1 py-2 px-3 rounded-xl border-2 border-black bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-black shadow-[2px_2px_0px_#000] cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <CheckCircle2 size={14} />
                              {pendingAction === `approve:${ev.id}` ? 'Approving...' : 'Approve & Go Live'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={pendingAction === `delete-evt:${ev.id}`}
                            onClick={() => deleteSubmittedEvent(ev.id)}
                            aria-label="Delete event"
                            title="Delete event"
                            className="ml-auto w-9 h-9 rounded-full border-2 border-black bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-[2px_2px_0px_#000] cursor-pointer flex items-center justify-center shrink-0 transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {editEvent && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Edit event"><form onSubmit={saveEventEdit} className={`max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border-2 ${theme.border} ${theme.cardBg} p-5 space-y-3`}>
                <div className="flex items-center justify-between"><h2 className="text-xl font-black">Edit event</h2><button type="button" onClick={() => setEditEvent(null)} aria-label="Close" className="p-2"><X size={18} /></button></div>
                {['title', 'organizer', 'date', 'time', 'location', 'redirectUrl', 'image', 'badge', 'description'].map((key) => <label key={key} className="block text-xs font-bold capitalize">{key}<input value={editEvent[key] || ''} onChange={(event) => setEditEvent({ ...editEvent, [key]: event.target.value })} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-2 text-sm ${theme.inputBg}`} /></label>)}
                <button className="w-full rounded-xl border-2 border-black bg-[#E11D48] py-3 text-sm font-black text-white">Save changes</button>
              </form></div>}
              {rejectingEvent && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Reject event"><form onSubmit={rejectEvent} className={`w-full max-w-lg rounded-2xl border-2 ${theme.border} ${theme.cardBg} p-5 space-y-3`}><div className="flex items-center justify-between"><h2 className="text-xl font-black">Reject {rejectingEvent.title}</h2><button type="button" onClick={() => setRejectingEvent(null)} aria-label="Close" className="p-2"><X size={18} /></button></div><label className="block text-xs font-bold">Feedback reason<textarea required minLength={2} maxLength={500} value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} className={`mt-1 w-full rounded-lg border-2 ${theme.border} p-3 text-sm ${theme.inputBg}`} rows={4} /></label><button className="w-full rounded-xl border-2 border-black bg-amber-300 py-3 text-sm font-black">Reject with feedback</button></form></div>}
              {socialDraftEvent && <div className="fixed inset-0 z-[70] overflow-y-auto bg-black/70 p-3 sm:p-8" role="dialog" aria-modal="true" aria-label="Broadcast approved event"><div className="mx-auto max-w-6xl rounded-2xl bg-[#FFFDF5] p-3 sm:p-6"><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-black">Broadcast approved event</h2><button type="button" onClick={() => setSocialDraftEvent(null)} className="rounded-lg border-2 border-black px-3 py-2 text-sm font-black">Close</button></div><SocialMediaHub darkMode={darkMode} initialEvent={socialDraftEvent} /></div></div>}
            </div>
          )}

          {/* TAB 5: NOTICES BROADCAST */}
          {activeTab === 'notices' && (
            <div className="space-y-6">
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <div>
                  <h1 className="text-2xl font-black font-arc-display uppercase">Campus Notices & Circulars</h1>
                  <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>Publish urgent campus alerts, exam schedules, and club circulars.</p>
                </div>
                <button 
                  type="button"
                  onClick={() => setShowNewNoticeModal(true)}
                  className="flex items-center gap-2 bg-[#E11D48] text-white font-bold text-sm px-4 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Draft New Notice</span>
                </button>
              </div>

              {query && filteredNotices.length === 0 && <p className={`text-sm ${theme.textMuted}`}>No notices match this search.</p>}

              {submittedEvents.length === 0 ? (
                <div className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-8 text-center text-sm ${theme.textMuted}`}>
                  No club event submissions yet. Events submitted from the Club Leader Portal will appear here for approval.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-black font-arc-display uppercase">
                      Club Submissions ({submittedEvents.length})
                    </h2>
                    <span className="text-xs font-bold opacity-70">
                      Approve pending events to publish them live on the website
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {submittedEvents.map((ev) => (
                      <div key={ev.id} className="space-y-3">
                        <MainEventCard event={ev} />
                        <div className="flex items-center gap-2.5 max-w-[400px] mx-auto px-1">
                          {ev.status === 'approved' ? (
                            <span className="px-3 py-1.5 rounded-xl border-2 border-black bg-emerald-500 text-white text-[11px] font-black uppercase inline-flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Live
                            </span>
                          ) : (
                            <span className="px-3 py-1.5 rounded-xl border-2 border-black bg-[#FFF1F2] text-[#E11D48] text-[11px] font-black uppercase inline-flex items-center gap-1.5">
                              <AlertCircle size={14} className="text-[#E11D48]" /> Pending
                            </span>
                          )}
                          {ev.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={pendingAction === `approve:${ev.id}`}
                              onClick={() => approveSubmittedEvent(ev.id)}
                              className="flex-1 py-2 px-3 rounded-xl border-2 border-black bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-black shadow-[2px_2px_0px_#000] cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <CheckCircle2 size={14} />
                              {pendingAction === `approve:${ev.id}` ? 'Approving...' : 'Approve & Go Live'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={pendingAction === `delete-evt:${ev.id}`}
                            onClick={() => deleteSubmittedEvent(ev.id)}
                            aria-label="Delete event"
                            title="Delete event"
                            className="ml-auto w-9 h-9 rounded-full border-2 border-black bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-[2px_2px_0px_#000] cursor-pointer flex items-center justify-center shrink-0 transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3 CARDS PER ROW - 2 columns on mobile */}
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
                {filteredNotices.map((n) => (
                  <div key={n.id} className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-5 ${theme.shadow} flex flex-col justify-between`}>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[10px] font-black uppercase bg-[#E11D48] text-white px-2 py-0.5 rounded border border-black shadow-[1px_1px_0_0_#000]">
                          {n.badge || 'NOTICE'}
                        </span>
                        <span className={`text-xs ${theme.textMuted} font-bold`}>{n.date || 'Today'}</span>
                      </div>

                      <h3 className="font-extrabold text-base leading-snug my-2">{n.title}</h3>
                      <p className={`text-xs ${theme.textMuted} font-medium line-clamp-3`}>
                        {n.excerpt || n.content || 'No content provided.'}
                      </p>
                    </div>

                    <div className={`border-t-2 ${theme.itemBorder} pt-3 mt-4 flex items-center justify-between`}>
                      <span className={`text-[11px] font-bold ${theme.textMuted}`}>{n.category || 'Official Circular'}</span>
                      <button 
                        type="button"
                        onClick={() => deleteRecord('notices', n.id)}
                        disabled={pendingAction === `delete-notices:${n.id}`}
                        className="text-xs font-bold text-rose-500 hover:text-rose-400 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: GOOGLE FORMS HUB */}
          {activeTab === 'forms' && (
            <div className="space-y-6">
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <div>
                  <h1 className="text-2xl font-black font-arc-display uppercase">Google Forms Hub</h1>
                  <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>Create, link, and publish Google Forms for club recruitment, auditions, and stall applications.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href="https://forms.new"
                    target="_blank"
                    rel="noreferrer"
                    className={`flex items-center gap-1.5 text-xs font-bold border-2 ${theme.border} ${theme.cardBg} px-3 py-2 rounded-xl ${theme.shadowSm} hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors`}
                  >
                    <span>Create on Google Forms</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button 
                    type="button"
                    onClick={() => setShowCreateFormModal(true)}
                    className="flex items-center gap-1.5 bg-[#E11D48] text-white text-xs font-bold px-3.5 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Link New Form</span>
                  </button>
                </div>
              </div>

              {query && formsList.length > 0 && filteredForms.length === 0 && <p className={`text-sm ${theme.textMuted}`}>No forms match this search.</p>}

              {submittedEvents.length === 0 ? (
                <div className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-8 text-center text-sm ${theme.textMuted}`}>
                  No club event submissions yet. Events submitted from the Club Leader Portal will appear here for approval.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-black font-arc-display uppercase">
                      Club Submissions ({submittedEvents.length})
                    </h2>
                    <span className="text-xs font-bold opacity-70">
                      Approve pending events to publish them live on the website
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {submittedEvents.map((ev) => (
                      <div key={ev.id} className="space-y-3">
                        <MainEventCard event={ev} />
                        <div className="flex items-center gap-2.5 max-w-[400px] mx-auto px-1">
                          {ev.status === 'approved' ? (
                            <span className="px-3 py-1.5 rounded-xl border-2 border-black bg-emerald-500 text-white text-[11px] font-black uppercase inline-flex items-center gap-1.5">
                              <CheckCircle2 size={14} /> Live
                            </span>
                          ) : (
                            <span className="px-3 py-1.5 rounded-xl border-2 border-black bg-[#FFF1F2] text-[#E11D48] text-[11px] font-black uppercase inline-flex items-center gap-1.5">
                              <AlertCircle size={14} className="text-[#E11D48]" /> Pending
                            </span>
                          )}
                          {ev.status !== 'approved' && (
                            <button
                              type="button"
                              disabled={pendingAction === `approve:${ev.id}`}
                              onClick={() => approveSubmittedEvent(ev.id)}
                              className="flex-1 py-2 px-3 rounded-xl border-2 border-black bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-black shadow-[2px_2px_0px_#000] cursor-pointer inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <CheckCircle2 size={14} />
                              {pendingAction === `approve:${ev.id}` ? 'Approving...' : 'Approve & Go Live'}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={pendingAction === `delete-evt:${ev.id}`}
                            onClick={() => deleteSubmittedEvent(ev.id)}
                            aria-label="Delete event"
                            title="Delete event"
                            className="ml-auto w-9 h-9 rounded-full border-2 border-black bg-[#E11D48] hover:bg-[#BE123C] text-white shadow-[2px_2px_0px_#000] cursor-pointer flex items-center justify-center shrink-0 transition-colors"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3 CARDS PER ROW - 2 columns on mobile */}
              {formsList.length === 0 ? (
                <div className={`border-2 border-dashed ${theme.itemBorder} rounded-2xl p-12 text-center`}>
                  <FileSpreadsheet className="w-12 h-12 text-neutral-400 mx-auto mb-3" />
                  <h3 className="font-extrabold text-base mb-1">No Google Forms Linked Yet</h3>
                  <p className={`text-xs ${theme.textMuted} font-medium max-w-sm mx-auto mb-4`}>
                    Link your live Google Forms here so students across Amity campuses can access official recruitment, stall booking, and audition links.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowCreateFormModal(true)}
                    className="bg-[#E11D48] text-white text-xs font-bold px-4 py-2 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000]"
                  >
                    + Link First Google Form
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
                  {filteredForms.map((form) => (
                    <div key={form.id} className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-5 ${theme.shadow} flex flex-col justify-between`}>
                      <div>
                        {/* Header with Category & Status */}
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className={`text-[10px] font-black uppercase ${theme.subCardBg} ${theme.textPrimary} px-2 py-0.5 rounded border ${theme.border} ${theme.shadowSm}`}>
                            {form.category}
                          </span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded border bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-black`}>
                            {form.status || 'Active'}
                          </span>
                        </div>

                        <h3 className="font-extrabold text-base leading-tight my-2">{form.title}</h3>

                        <div className={`${theme.subCardBg} border-2 ${theme.border} rounded-xl p-3 my-3 text-xs space-y-1`}>
                          <div className={`text-[10px] font-bold ${theme.textMuted} uppercase`}>Google Form URL</div>
                          <div className="font-mono text-xs truncate text-[#E11D48]">{form.google_form_url}</div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className={`border-t-2 ${theme.border} ${theme.subCardBg} -mx-5 -mb-5 p-3 mt-4 flex items-center justify-between gap-2`}>
                        <a
                          href={form.google_form_url}
                          target="_blank"
                          rel="noreferrer"
                          className={`text-xs font-black ${theme.buttonOutline} border-2 px-3 py-1.5 rounded-xl ${theme.shadowSm} flex items-center gap-1`}
                        >
                          <span>Open Form</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => deleteRecord('forms', form.id)}
                          disabled={pendingAction === `delete-forms:${form.id}`}
                          className="text-xs font-bold text-rose-500 hover:text-rose-400 px-2 py-1 disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 7: RAZORPAY LEDGER */}
          {activeTab === 'razorpay' && (
            <div className="space-y-6">
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <div>
                  <h1 className="text-2xl font-black font-arc-display uppercase">Razorpay Operations & Ledger</h1>
                  <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>Live order statuses, payment capture verification, and refund management.</p>
                </div>
                <div className={`border-2 ${
                  isRazorpayConfigured 
                    ? darkMode ? 'border-emerald-600 bg-emerald-950/60 text-emerald-300' : 'border-emerald-500 bg-emerald-50 text-emerald-900'
                    : darkMode ? 'border-amber-600 bg-amber-950/60 text-amber-300' : 'border-amber-500 bg-amber-50 text-amber-900'
                } font-black text-xs px-3 py-1.5 rounded-xl flex items-center gap-2`}>
                  <span className={`w-2 h-2 rounded-full ${isRazorpayConfigured ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                  {isRazorpayConfigured ? 'Razorpay Keys: Configured' : 'Razorpay: Keys Required'}
                </div>
              </div>

              {/* Transactions Table / Cards */}
              <div className={`border-2 ${theme.border} ${theme.cardBg} rounded-2xl overflow-hidden ${theme.shadow}`}>
                <div className={`p-4 ${theme.subCardBg} border-b-2 ${theme.border} flex items-center justify-between`}>
                  <span className="font-extrabold text-sm font-arc-display">Live Payment Transactions</span>
                  <button 
                    type="button"
                    onClick={syncOrders}
                    disabled={isSyncingOrders}
                    className={`text-xs font-bold flex items-center gap-1.5 border-2 ${theme.border} ${theme.cardBg} px-2.5 py-1 rounded-lg ${theme.shadowSm} disabled:opacity-50`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOrders ? 'animate-spin' : ''}`} />
                    <span>{isSyncingOrders ? 'Syncing...' : 'Sync'}</span>
                  </button>
                </div>

                {query && filteredOrders.length === 0 ? (
                  <div className="p-12 text-center text-sm text-neutral-500">No Razorpay orders match this search.</div>
                ) : orders.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <CreditCard className="w-12 h-12 text-neutral-400 mx-auto" />
                    <h3 className="font-black text-base">No Razorpay Orders</h3>
                    <p className={`text-xs ${theme.textMuted} max-w-md mx-auto`}>
                      {isRazorpayConfigured 
                        ? 'No student payments or ticket registrations captured yet on your live Razorpay account.'
                        : 'Configure your RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings or the API Vault to display live captured orders.'}
                    </p>
                    {!isRazorpayConfigured && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('settings')}
                        className="bg-[#E11D48] text-white text-xs font-black px-4 py-2 rounded-xl border-2 border-black shadow-[2px_2px_0_0_#000]"
                      >
                        Go to Settings →
                      </button>
                    )}
                  </div>
                ) : (
                  <div className={`divide-y-2 ${theme.divideColor}`}>
                    {filteredOrders.map((o) => (
                      <div key={o.id} className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:${darkMode ? 'bg-white/5' : 'bg-neutral-50'} transition-colors`}>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-sm">{o.amount}</span>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${
                              o.status === 'captured' 
                                ? darkMode ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500' : 'bg-emerald-100 text-emerald-800 border-black'
                                : darkMode ? 'bg-rose-950/80 text-rose-300 border-rose-500' : 'bg-rose-100 text-rose-800 border-black'
                            }`}>
                              {o.status.toUpperCase()}
                            </span>
                            <span className="text-xs text-neutral-500 font-mono break-all">{o.orderId}</span>
                          </div>
                          <div className="font-bold text-xs mt-1">{o.title}</div>
                          <div className={`text-[11px] ${theme.textMuted} font-medium break-words`}>
                            {o.status === 'captured' || o.status === 'partially_refunded' || o.status === 'refunded'
                              ? `Paid by ${o.user} (${o.email})`
                              : 'Payment not captured'} • {o.method} • {o.date}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {['captured', 'partially_refunded'].includes(o.status) ? (
                            <button 
                              type="button"
                              disabled={pendingAction === `refund:${o.orderId}`}
                              onClick={() => handleRefundOrder(o)}
                              className={`text-xs font-bold text-rose-500 ${darkMode ? 'bg-rose-950/50 border-rose-500/40' : 'bg-rose-50 border-black'} border-2 px-3 py-1.5 rounded-xl ${theme.shadowSm} disabled:opacity-50`}
                            >
                              {pendingAction === `refund:${o.orderId}` ? 'Processing...' : o.status === 'partially_refunded' ? 'Refund Remaining' : 'Process Refund'}
                            </button>
                          ) : (
                            <span className={`text-xs font-bold ${theme.textMuted}`}>{o.status.replaceAll('_', ' ')}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: API KEYS & NOTES */}
          {activeTab === 'apikeys' && (
            <div className="space-y-6">
              {/* Header Card */}
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider bg-[#E11D48] text-white px-2 py-0.5 rounded border border-black">
                      VAULT & SECRET NOTES
                    </span>
                    <span className={`text-xs ${theme.textMuted} font-bold`}>
                      {apiKeysList.length} Stored Credentials
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black font-arc-display uppercase tracking-tight mt-1">
                    API Keys & Encrypted Notes
                  </h1>
                  <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>
                    Superadmin-only encrypted notes for service credentials. Values are encrypted at rest and revealed only on request.
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAddKeyModal(true)}
                    className="flex items-center gap-2 bg-[#E11D48] text-white font-black text-sm px-4 py-2.5 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] hover:bg-[#881337] transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Key / Note</span>
                  </button>
                </div>
              </div>

              {/* Quick Info Banner */}
              <div className={`p-4 rounded-xl border-2 ${darkMode ? 'bg-amber-950/30 border-amber-500/40 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-950'} flex items-start gap-3 text-xs`}>
                <Lock className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <span className="font-bold">Encrypted Storage:</span> Secret values are encrypted with AES-GCM. List responses contain only hints; revealing or copying requires a superadmin session.
                </div>
              </div>

              {query && apiKeysList.length > 0 && filteredKeys.length === 0 && <p className={`text-sm ${theme.textMuted}`}>No stored secrets match this search.</p>}

              {/* Keys Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {apiKeysList.length === 0 ? (
                  <div className={`col-span-full border-2 border-dashed ${theme.border} p-12 text-center rounded-2xl ${theme.cardBg}`}>
                    <Key className="w-10 h-10 mx-auto text-neutral-400 mb-2" />
                    <h3 className="font-black text-base">No API Keys or Secret Notes Yet</h3>
                    <p className={`text-xs ${theme.textMuted} mt-1 mb-4`}>Save your Cloudinary, Google Forms API, or private webhook secrets here.</p>
                    <button
                      type="button"
                      onClick={() => setShowAddKeyModal(true)}
                      className="inline-flex items-center gap-2 bg-[#E11D48] text-white text-xs font-black px-4 py-2 rounded-xl border-2 border-black shadow-[2px_2px_0_0_#000]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add First Key</span>
                    </button>
                  </div>
                ) : (
                  filteredKeys.map((item) => {
                    const isRevealed = !!revealedKeys[item.id];
                    return (
                      <div 
                        key={item.id}
                        className={`border-2 ${theme.border} ${theme.cardBg} p-5 rounded-2xl ${theme.shadow} flex flex-col justify-between space-y-4 transition-all hover:translate-y-[-2px]`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border border-black bg-neutral-100 text-black dark:bg-neutral-800 dark:text-neutral-200">
                                {item.category || 'Secret'}
                              </span>
                              <span className={`text-[10px] ${theme.textMuted} font-mono`}>
                                {item.created_at ? item.created_at.split(' ')[0] : ''}
                              </span>
                            </div>
                            <h3 className="text-base font-black font-arc-display mt-1.5 flex items-center gap-2">
                              <Key className="w-4 h-4 text-[#E11D48]" />
                              {item.label}
                            </h3>
                            {item.decryptable === false && (
                              <p className="text-xs text-red-600 dark:text-red-400 mt-1">Cannot decrypt with the current encryption key. Restore the original key or re-enter this credential.</p>
                            )}
                          </div>
                          
                          <button
                            type="button"
                            onClick={() => handleDeleteApiKey(item.id)}
                            disabled={pendingAction === `delete-key:${item.id}`}
                            className="p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors border border-transparent hover:border-red-300 disabled:opacity-50"
                            title="Delete Key Note"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Secret Key Mask / Unmask Box */}
                        <div className={`p-3 rounded-xl border-2 ${theme.border} ${darkMode ? 'bg-neutral-900' : 'bg-white'} flex items-center justify-between gap-2`}>
                          <div className="font-mono text-xs overflow-x-auto whitespace-nowrap scrollbar-none select-all text-neutral-800 dark:text-neutral-200">
                            {isRevealed ? revealedKeys[item.id] : (item.hint || '••••••••')}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleRevealedKey(item.id)}
                              disabled={item.decryptable === false || pendingAction === `reveal-key:${item.id}`}
                              className={`p-1.5 rounded-lg border ${theme.border} ${theme.cardBg} hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors disabled:opacity-50`}
                              title={isRevealed ? "Hide Secret" : "Reveal Secret"}
                            >
                              {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(item)}
                              disabled={item.decryptable === false}
                              className="p-1.5 rounded-lg border-2 border-black bg-[#E11D48] text-white hover:bg-[#881337] transition-colors shadow-[1px_1px_0_0_#000]"
                              title="Copy to clipboard"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 8: SUPERADMIN PROFILE */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div className={`border-2 ${theme.border} ${theme.cardBg} p-6 rounded-2xl ${theme.shadow}`}>
                <h1 className="text-2xl font-black font-arc-display uppercase">SuperAdmin Access & Audit History</h1>
                <p className={`text-sm ${theme.textMuted} font-medium mt-1`}>Current session, checked service status, and persisted administrative mutations.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-6 ${theme.shadow} space-y-4`}>
                  <h2 className="text-base font-black font-arc-display flex items-center gap-2 pb-3 border-b-2 border-black/10 dark:border-white/10">
                    <KeyRound className="w-5 h-5 text-[#E11D48]" /> Current Access
                  </h2>
                  <div className="space-y-3 text-xs">
                    <div className={`${theme.subCardBg} border-2 ${theme.border} rounded-xl p-3.5 space-y-1`}>
                      <span className={`${theme.textMuted} font-bold text-[10px] uppercase`}>Signed-in account</span>
                      <div className="font-bold break-all">{sessionUser.name}</div>
                      <div className={`${theme.textMuted} break-all`}>{sessionUser.email}</div>
                    </div>
                    <div className={`${theme.subCardBg} border-2 ${theme.border} rounded-xl p-3.5 space-y-1`}>
                      <span className={`${theme.textMuted} font-bold text-[10px] uppercase`}>Session protection</span>
                      <div className="font-bold">Signed HttpOnly cookie</div>
                      <div className={`${theme.textMuted}`}>Role: {sessionUser.role}</div>
                    </div>
                    <div className={`${theme.subCardBg} border-2 ${theme.border} rounded-xl p-3.5 space-y-1`}>
                      <span className={`${theme.textMuted} font-bold text-[10px] uppercase`}>Supabase</span>
                      <div className="font-bold">{adminStatus?.supabase?.reachable ? 'Reachable' : adminStatus?.supabase?.configured ? 'Configured, unreachable' : 'Not configured'}</div>
                      <div className={`${theme.textMuted} break-all`}>{adminStatus?.supabase?.error || settings.supabaseUrl || 'No endpoint configured'}</div>
                    </div>
                    <div className={`${theme.subCardBg} border-2 ${theme.border} rounded-xl p-3.5 space-y-1`}>
                      <span className={`${theme.textMuted} font-bold text-[10px] uppercase`}>Local persistence</span>
                      <div className="font-bold">SQLite application records</div>
                      <div className={`${theme.textMuted}`}>Notices, forms, secrets, events, and audit logs</div>
                    </div>
                  </div>
                </div>

                <div className={`lg:col-span-2 ${theme.cardBg} border-2 ${theme.border} rounded-2xl p-6 ${theme.shadow}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h3 className="text-base font-black font-arc-display flex items-center gap-2">
                      <Clock className="w-5 h-5 text-[#E11D48]" /> Persisted Mutation History
                    </h3>
                    <button type="button" onClick={refreshAudit} className={`text-xs font-bold border-2 ${theme.border} rounded-lg px-2.5 py-1 ${theme.subCardBg}`}>Refresh</button>
                  </div>
                  {auditLogs.length === 0 ? (
                    <div className={`border-2 border-dashed ${theme.border} rounded-xl p-8 text-center text-sm ${theme.textMuted}`}>
                      No successful admin mutations have been recorded yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {auditLogs.map((log) => (
                        <div key={log.id} className={`border-2 ${theme.border} ${theme.subCardBg} p-3 rounded-xl flex items-center justify-between gap-3`}>
                          <div className="min-w-0">
                            <div className="font-bold break-words text-neutral-900 dark:text-neutral-100">{log.action}</div>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                              <span className="text-[10px] font-black uppercase text-[#E11D48]">{log.category}</span>
                              <span className={`text-[10px] ${theme.textMuted}`}>• {new Date(`${log.created_at}Z`).toLocaleString()}</span>
                            </div>
                          </div>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded border border-black bg-white text-black dark:bg-neutral-800 dark:text-neutral-200 shrink-0">RECORDED</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 9: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* Header Card */}
              <div className={`border-2 ${theme.border} ${theme.cardBg} p-4 sm:p-6 rounded-2xl ${theme.shadow} flex flex-col xl:flex-row xl:items-center justify-between gap-4`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="bg-[#E11D48] text-white text-[11px] font-black px-2.5 py-0.5 rounded-md uppercase tracking-wider">System Control</span>
                    <span className="text-xs font-bold text-neutral-500">• {adminStatus?.environment || 'Unknown'} Environment</span>
                  </div>
                  <h1 className="text-2xl font-black font-arc-display uppercase mt-1">System & Switchboard Settings</h1>
                  <p className={`text-xs ${theme.textMuted} font-medium mt-0.5`}>
                    Direct bi-directional synchronizer for environment variables, multi-campus domain router, and API credentials.
                  </p>
                </div>
                
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <button 
                    type="button"
                    onClick={reloadSettings}
                    className={`px-3 py-2.5 rounded-xl border-2 ${theme.border} font-black text-xs ${theme.cardBg} ${theme.shadowSm} hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1.5`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reload .env</span>
                  </button>

                  <button 
                    type="button"
                    disabled={isSavingSettings}
                    onClick={handleSaveSystemSettings}
                    className="flex items-center gap-2 bg-[#E11D48] text-white font-black text-xs px-5 py-2.5 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] hover:bg-[#881337] transition-all disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSavingSettings ? 'Syncing...' : 'Save & Sync to .env'}</span>
                  </button>
                </div>
              </div>

              {/* Quick Status / Environment Cards */}
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-4 gap-3">
                <div className={`p-4 rounded-xl border-2 ${theme.border} ${theme.cardBg} ${theme.shadowSm}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-black uppercase ${theme.textMuted}`}>Razorpay</span>
                    <span className={`w-2.5 h-2.5 rounded-full ${settingsConfigured.razorpay_key_secret_configured ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                  </div>
                  <div className="text-sm font-black mt-1">{settingsConfigured.razorpay_key_secret_configured ? 'Credentials Saved' : 'Pending Credentials'}</div>
                  <div className={`text-[10px] ${theme.textMuted} mt-0.5 font-mono truncate`}>{settings.razorpayKeyId || 'Not connected'}</div>
                </div>

                <div className={`p-4 rounded-xl border-2 ${theme.border} ${theme.cardBg} ${theme.shadowSm}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-black uppercase ${theme.textMuted}`}>Supabase DB</span>
                    <span className={`w-2.5 h-2.5 rounded-full ${adminStatus?.supabase?.reachable ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                  </div>
                  <div className="text-sm font-black mt-1">{adminStatus?.supabase?.reachable ? 'Reachable' : adminStatus?.supabase?.configured ? 'Unreachable' : 'Not Configured'}</div>
                  <div className={`text-[10px] ${theme.textMuted} mt-0.5 truncate`}>{settings.supabaseUrl || 'No endpoint configured'}</div>
                </div>

                <div className={`p-4 rounded-xl border-2 ${theme.border} ${theme.cardBg} ${theme.shadowSm}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-black uppercase ${theme.textMuted}`}>Groq AI Engine</span>
                    <span className={`w-2.5 h-2.5 rounded-full ${adminStatus?.groqConfigured ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                  </div>
                  <div className="text-sm font-black mt-1 break-all">{adminStatus?.groqConfigured ? 'qwen/qwen3.8-27b' : 'Missing Key'}</div>
                  <div className={`text-[10px] ${theme.textMuted} mt-0.5`}>Notice reformatting</div>
                </div>

                <div className={`p-4 rounded-xl border-2 ${theme.border} ${theme.cardBg} ${theme.shadowSm}`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-black uppercase ${theme.textMuted}`}>Meta Graph API</span>
                    <span className={`w-2.5 h-2.5 rounded-full ${adminStatus?.socials?.instagram?.configured || adminStatus?.socials?.threads?.configured ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                  </div>
                  <div className="text-sm font-black mt-1">{adminStatus?.socials?.instagram?.configured || adminStatus?.socials?.threads?.configured ? 'Credentials Saved' : 'Not Configured'}</div>
                  <div className={`text-[10px] ${theme.textMuted} mt-0.5`}>Managed in server environment</div>
                </div>
              </div>

              {/* Settings Section Tabs Filter */}
              <div className="flex flex-wrap gap-2 pt-1 pb-1">
                {[
                  { id: 'all', label: 'All Settings' },
                  { id: 'payments', label: 'Razorpay 2.0' },
                  { id: 'cloud', label: 'Storage & Supabase' },
                  { id: 'ai', label: 'Groq AI & Social' }
                ].map(sec => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSettingsSection(sec.id)}
                    className={`px-3 py-1.5 rounded-lg border-2 font-black text-xs transition-all ${
                      activeSettingsSection === sec.id
                        ? 'bg-[#E11D48] text-white border-black shadow-[2px_2px_0_0_#000]'
                        : `${theme.cardBg} ${theme.textPrimary} ${theme.border} hover:bg-neutral-100 dark:hover:bg-neutral-800`
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>

              {/* Settings Form Cards */}
              <div className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl p-6 ${theme.shadow} space-y-8`}>
                
                {/* SECTION 1: Razorpay 2.0 Config */}
                {(activeSettingsSection === 'all' || activeSettingsSection === 'payments') && (
                  <div className={`space-y-4 pb-6 ${activeSettingsSection === 'all' ? `border-b-2 ${theme.itemBorder}` : ''}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="p-2 shrink-0 bg-[#E11D48]/10 text-[#E11D48] rounded-xl border border-[#E11D48]/30">
                          <CreditCard className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-black font-arc-display">Razorpay 2.0 Gateway Integration</h3>
                          <p className={`text-xs ${theme.textMuted}`}>Used for campus fest stall payments, merchandise sales, and ticket checkout.</p>
                        </div>
                      </div>
                      <span className={`self-start sm:self-auto shrink-0 text-[10px] font-black uppercase px-2.5 py-1 rounded-md border ${settingsConfigured.razorpay_key_secret_configured ? 'bg-emerald-50 text-emerald-800 border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 border-amber-400'}`}>
                        {settingsConfigured.razorpay_key_secret_configured ? 'CREDENTIALS SAVED' : 'CREDENTIALS REQUIRED'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className={`block text-xs font-black uppercase ${theme.textMuted}`}>Razorpay Key ID</label>
                          <span className="text-[10px] font-bold text-neutral-400">rzp_live_... or rzp_test_...</span>
                        </div>
                        <input 
                          type="text" 
                          placeholder="rzp_test_..."
                          value={settings.razorpayKeyId}
                          onChange={(e) => setSettings({ ...settings, razorpayKeyId: e.target.value })}
                          className={`w-full text-xs font-mono border-2 ${theme.border} rounded-xl p-3 ${theme.inputBg} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`}
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className={`block text-xs font-black uppercase ${theme.textMuted}`}>Razorpay Key Secret</label>
                          <button
                            type="button"
                            onClick={() => setShowSecrets(p => ({ ...p, razorpaySecret: !p.razorpaySecret }))}
                            className={`text-[10px] font-black uppercase text-[#E11D48] hover:underline flex items-center gap-1`}
                          >
                            {showSecrets.razorpaySecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            <span>{showSecrets.razorpaySecret ? 'Hide' : 'Reveal'}</span>
                          </button>
                        </div>
                        <input 
                          type={showSecrets.razorpaySecret ? "text" : "password"} 
                          placeholder="••••••••••••••••••••••••••••••"
                          value={settings.razorpayKeySecret}
                          onChange={(e) => setSettings({ ...settings, razorpayKeySecret: e.target.value })}
                          className={`w-full text-xs font-mono border-2 ${theme.border} rounded-xl p-3 ${theme.inputBg} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className={`block text-xs font-black uppercase ${theme.textMuted}`}>Webhook Secret Signature</label>
                          <button
                            type="button"
                            onClick={() => setShowSecrets(p => ({ ...p, razorpayWebhook: !p.razorpayWebhook }))}
                            className={`text-[10px] font-black uppercase text-[#E11D48] hover:underline flex items-center gap-1`}
                          >
                            {showSecrets.razorpayWebhook ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            <span>{showSecrets.razorpayWebhook ? 'Hide' : 'Reveal'}</span>
                          </button>
                        </div>
                        <input 
                          type={showSecrets.razorpayWebhook ? "text" : "password"} 
                          placeholder="Webhook secret configured in Razorpay Dashboard"
                          value={settings.razorpayWebhookSecret}
                          onChange={(e) => setSettings({ ...settings, razorpayWebhookSecret: e.target.value })}
                          className={`w-full text-xs font-mono border-2 ${theme.border} rounded-xl p-3 ${theme.inputBg} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`}
                        />
                      </div>

                      <div className={`p-3 rounded-xl border-2 ${theme.itemBorder} ${theme.subCardBg} flex flex-col justify-between`}>
                        <div className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider">FastAPI Webhook Listener Endpoint</div>
                        <div className="flex items-center justify-between mt-1 gap-2">
                          <code className="text-xs font-mono font-bold text-[#E11D48] truncate">
                            /api/v1/payments/webhook
                          </code>
                          <button
                            type="button"
                            onClick={() => copyText(`${window.location.origin}/api/v1/payments/webhook`, 'Webhook Endpoint')}
                            className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
                            title="Copy webhook URL"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 2: Cloudinary & Supabase Database */}
                {(activeSettingsSection === 'all' || activeSettingsSection === 'cloud') && (
                  <div className={`space-y-4 pb-6 ${activeSettingsSection === 'all' ? `border-b-2 ${theme.itemBorder}` : ''}`}>
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-indigo-500/10 text-indigo-500 rounded-xl border border-indigo-500/30">
                        <KeyRound className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-black font-arc-display">Storage CDN & Database Persistence</h3>
                        <p className={`text-xs ${theme.textMuted}`}>Cloudinary for fast student image uploads; Supabase PostgreSQL for persistent tables.</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className={`block text-xs font-black uppercase ${theme.textMuted} mb-1`}>Cloudinary Cloud Name</label>
                        <input 
                          type="text" 
                          placeholder="e.g. afterclass-cloud"
                          value={settings.cloudinaryCloud}
                          onChange={(e) => setSettings({ ...settings, cloudinaryCloud: e.target.value })}
                          className={`w-full text-xs font-mono border-2 ${theme.border} rounded-xl p-3 ${theme.inputBg} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`}
                        />
                      </div>
                      <div>
                        <label className={`block text-xs font-black uppercase ${theme.textMuted} mb-1`}>Cloudinary API Key</label>
                        <input 
                          type="text" 
                          placeholder="e.g. 712575711659153"
                          value={settings.cloudinaryApiKey}
                          onChange={(e) => setSettings({ ...settings, cloudinaryApiKey: e.target.value })}
                          className={`w-full text-xs font-mono border-2 ${theme.border} rounded-xl p-3 ${theme.inputBg} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`}
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className={`block text-xs font-black uppercase ${theme.textMuted}`}>Cloudinary API Secret</label>
                          <button
                            type="button"
                            onClick={() => setShowSecrets(p => ({ ...p, cloudinarySecret: !p.cloudinarySecret }))}
                            className={`text-[10px] font-black uppercase text-[#E11D48] hover:underline flex items-center gap-1`}
                          >
                            {showSecrets.cloudinarySecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            <span>{showSecrets.cloudinarySecret ? 'Hide' : 'Reveal'}</span>
                          </button>
                        </div>
                        <input 
                          type={showSecrets.cloudinarySecret ? "text" : "password"} 
                          placeholder="••••••••••••••••••••••••••••••"
                          value={settings.cloudinaryApiSecret}
                          onChange={(e) => setSettings({ ...settings, cloudinaryApiSecret: e.target.value })}
                          className={`w-full text-xs font-mono border-2 ${theme.border} rounded-xl p-3 ${theme.inputBg} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                      <div>
                        <label className={`block text-xs font-black uppercase ${theme.textMuted} mb-1`}>Supabase Endpoint URL</label>
                        <input 
                          type="text" 
                          placeholder="https://your-project.supabase.co"
                          value={settings.supabaseUrl}
                          onChange={(e) => setSettings({ ...settings, supabaseUrl: e.target.value })}
                          className={`w-full text-xs font-mono border-2 ${theme.border} rounded-xl p-3 ${theme.inputBg} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`}
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className={`block text-xs font-black uppercase ${theme.textMuted}`}>Supabase Publishable Key</label>
                          <button
                            type="button"
                            onClick={() => setShowSecrets(p => ({ ...p, supabaseKey: !p.supabaseKey }))}
                            className={`text-[10px] font-black uppercase text-[#E11D48] hover:underline flex items-center gap-1`}
                          >
                            {showSecrets.supabaseKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            <span>{showSecrets.supabaseKey ? 'Hide' : 'Reveal'}</span>
                          </button>
                        </div>
                        <input 
                          type={showSecrets.supabaseKey ? "text" : "password"} 
                          placeholder="sb_publishable_..."
                          value={settings.supabasePublishableKey}
                          onChange={(e) => setSettings({ ...settings, supabasePublishableKey: e.target.value })}
                          className={`w-full text-xs font-mono border-2 ${theme.border} rounded-xl p-3 ${theme.inputBg} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 3: Groq AI & Meta Graph API */}
                {(activeSettingsSection === 'all' || activeSettingsSection === 'ai') && (
                  <div className={`space-y-4 pb-6 ${activeSettingsSection === 'all' ? `border-b-2 ${theme.itemBorder}` : ''}`}>
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-emerald-500/10 text-emerald-500 rounded-xl border border-emerald-500/30">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-black font-arc-display">Groq AI Engine & Meta Graph API</h3>
                        <p className={`text-xs ${theme.textMuted}`}>Automated campus notice parsing (`qwen/qwen3.8-27b`). Social provider credentials are managed in the server environment.</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className={`block text-xs font-black uppercase ${theme.textMuted}`}>Groq API Secret Key</label>
                          <button
                            type="button"
                            onClick={() => setShowSecrets(p => ({ ...p, groqKey: !p.groqKey }))}
                            className={`text-[10px] font-black uppercase text-[#E11D48] hover:underline flex items-center gap-1`}
                          >
                            {showSecrets.groqKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                            <span>{showSecrets.groqKey ? 'Hide' : 'Reveal'}</span>
                          </button>
                        </div>
                        <input 
                          type={showSecrets.groqKey ? "text" : "password"} 
                          placeholder="gsk_..."
                          value={settings.groqApiKey}
                          onChange={(e) => setSettings({ ...settings, groqApiKey: e.target.value })}
                          className={`w-full text-xs font-mono border-2 ${theme.border} rounded-xl p-3 ${theme.inputBg} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`}
                        />
                      </div>

                      <div className={`rounded-xl border-2 ${theme.itemBorder} ${theme.subCardBg} p-3 text-xs`}>
                        <div className={`font-black uppercase ${theme.textMuted} mb-1`}>Social provider credentials</div>
                        <div className="flex flex-wrap gap-2">
                          {['instagram', 'threads', 'twitter', 'linkedin', 'reddit'].map(platform => (
                            <span key={platform} className={`rounded border px-2 py-1 font-bold ${adminStatus?.socials?.[platform]?.configured ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300' : 'border-amber-500 text-amber-700 dark:text-amber-300'}`}>
                              {platform}: {adminStatus?.socials?.[platform]?.configured ? 'saved' : 'missing'}
                            </span>
                          ))}
                        </div>
                        <p className={`${theme.textMuted} mt-2`}>Configure access tokens in backend .env. An app ID alone cannot publish or sync posts.</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Bottom Action Bar */}
                <div className={`pt-4 border-t-2 ${theme.itemBorder} flex flex-col sm:flex-row items-center justify-between gap-3`}>
                  <div className={`text-xs ${theme.textMuted} flex items-center gap-1.5`}>
                    <Lock className="w-3.5 h-3.5 text-neutral-400" />
                    <span>Saved to backend <code className="font-mono font-bold">.env</code>. Leave secret fields blank to keep existing values.</span>
                  </div>

                  <button 
                    type="button"
                    disabled={isSavingSettings}
                    onClick={handleSaveSystemSettings}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[#E11D48] text-white font-black text-xs px-6 py-3 rounded-xl border-2 border-black shadow-[3px_3px_0_0_#000] hover:bg-[#881337] transition-all disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSavingSettings ? 'Synchronizing .env...' : 'Save & Sync System Settings'}</span>
                  </button>
                </div>

              </div>
            </div>
          )}

        </main>
      </div>

      {/* MODAL: TRANSFER CLUB OWNERSHIP */}

      {/* MODAL: TRANSFER CLUB OWNERSHIP */}
      {selectedClub && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl max-w-md w-full p-6 ${theme.shadow} space-y-4`}>
            <div className={`flex items-center justify-between border-b-2 ${theme.itemBorder} pb-3`}>
              <h2 className="text-lg font-black font-arc-display">Manage Club Ownership</h2>
              <button type="button" onClick={() => setSelectedClub(null)} className={`${theme.textMuted} hover:${theme.textPrimary} font-black`}>✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="font-bold">Transfer lead privileges for: <span className="text-[#E11D48]">{selectedClub.name}</span></div>
              
              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>New Student Lead Name</label>
                <input 
                  type="text" 
                  id="newLeadName"
                  placeholder="e.g. Ananya Sen (ECE 2nd Year)" 
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} focus:outline-none`}
                  defaultValue={selectedClub.lead || ''}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>Student Email</label>
                <input 
                  type="email" 
                  id="newLeadEmail"
                  placeholder="e.g. ananya.s@amity.edu" 
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} focus:outline-none`}
                  defaultValue={selectedClub.leadEmail || ''}
                />
              </div>
            </div>

            <div className={`border-t-2 ${theme.border} pt-4 flex gap-2`}>
              <button 
                type="button"
                onClick={() => {
                  const name = document.getElementById('newLeadName').value;
                  const email = document.getElementById('newLeadEmail').value;
                  handleTransferOwnership(selectedClub.id, name, email);
                }}
                disabled={isTransferring}
                className={`w-full bg-[#E11D48] text-white font-black text-xs py-2.5 rounded-xl border-2 border-black ${theme.shadowSm} hover:bg-[#881337] disabled:opacity-50`}
              >
                {isTransferring ? 'Transferring...' : 'Confirm Ownership Transfer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: LINK NEW GOOGLE FORM */}
      {showCreateFormModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <form onSubmit={handleCreateGoogleForm} className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl max-w-md w-full p-6 ${theme.shadow} space-y-4`}>
            <div className={`flex items-center justify-between border-b-2 ${theme.itemBorder} pb-3`}>
              <h2 className="text-lg font-black font-arc-display flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#E11D48]" />
                Link New Google Form
              </h2>
              <button type="button" onClick={() => setShowCreateFormModal(false)} className={`${theme.textMuted} hover:${theme.textPrimary} font-black`}>✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>Form Title</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Dance Club Sangathan 2026 Auditions" 
                  value={newGoogleForm.title}
                  onChange={(e) => setNewGoogleForm({ ...newGoogleForm, title: e.target.value })}
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} focus:outline-none`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>Category</label>
                <select 
                  value={newGoogleForm.category}
                  onChange={(e) => setNewGoogleForm({ ...newGoogleForm, category: e.target.value })}
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} focus:outline-none`}
                >
                  <option value="Club Audition">Club Audition</option>
                  <option value="Event Registration">Event Registration</option>
                  <option value="Fest Stall Booking">Fest Stall Booking</option>
                  <option value="Student Feedback">Student Feedback</option>
                </select>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>Google Form Public Link (URL)</label>
                <input 
                  type="url" 
                  required
                  placeholder="https://docs.google.com/forms/d/e/.../viewform" 
                  value={newGoogleForm.google_form_url}
                  onChange={(e) => setNewGoogleForm({ ...newGoogleForm, google_form_url: e.target.value })}
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} font-mono focus:outline-none`}
                />
                <p className={`text-[10px] ${theme.textMuted} mt-1`}>
                  Don't have a form yet? <a href="https://forms.new" target="_blank" rel="noreferrer" className="text-[#E11D48] underline font-bold">Create one on Google Forms</a> in 10 seconds.
                </p>
              </div>
            </div>

            <div className={`border-t-2 ${theme.border} pt-4`}>
              <button 
                type="submit"
                disabled={pendingAction === 'create-form'}
                className={`w-full bg-[#E11D48] text-white font-black text-xs py-2.5 rounded-xl border-2 border-black ${theme.shadowSm} hover:bg-[#881337] flex items-center justify-center gap-2 disabled:opacity-50`}
              >
                <Plus className="w-4 h-4" />
                <span>{pendingAction === 'create-form' ? 'Linking...' : 'Publish Google Form Link'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: POST NEW NOTICE */}
      {showNewNoticeModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateNotice} className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl max-w-md w-full p-6 ${theme.shadow} space-y-4`}>
            <div className={`flex items-center justify-between border-b-2 ${theme.itemBorder} pb-3`}>
              <div>
                <h2 className="text-lg font-black font-arc-display flex items-center gap-2">
                  <BellRing className="w-5 h-5 text-[#E11D48]" />
                  Broadcast Urgent Campus Notice
                </h2>
                <p className={`text-[11px] ${theme.textMuted}`}>Draft an announcement or polish rough notes instantly with Groq AI.</p>
              </div>
              <button type="button" onClick={() => setShowNewNoticeModal(false)} className={`${theme.textMuted} hover:${theme.textPrimary} font-black`}>✕</button>
            </div>

            <div className="space-y-3 text-xs">
              {/* AI Auto-Reformat Assistant Pill */}
              <div className={`p-3 rounded-xl border-2 ${darkMode ? 'bg-indigo-950/40 border-indigo-500/50 text-indigo-200' : 'bg-indigo-50 border-indigo-200 text-indigo-950'} flex items-center justify-between gap-3`}>
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="text-[11px] font-bold truncate">Draft rough notes below & click Reformat:</span>
                </div>
                <button
                  type="button"
                  disabled={isReformattingNotice}
                  onClick={handleAiReformatNotice}
                  className="bg-indigo-600 text-white font-black text-[10px] uppercase px-3 py-1.5 rounded-lg border border-black shadow-[1px_1px_0_0_#000] hover:bg-indigo-700 disabled:opacity-50 shrink-0 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{isReformattingNotice ? 'Reformatting...' : 'Groq AI Reformat'}</span>
                </button>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>Notice Title</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Revised Class Timings for Fest Rehearsals" 
                  value={newNotice.title}
                  onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} focus:outline-none`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>Urgency / Category</label>
                <select 
                  value={newNotice.category}
                  onChange={(e) => setNewNotice({ ...newNotice, category: e.target.value })}
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} focus:outline-none`}
                >
                  <option value="Urgent Alert">Urgent Alert</option>
                  <option value="Exam & Academics">Exam & Academics</option>
                  <option value="Cultural Fest">Cultural Fest</option>
                  <option value="Campus Facilities">Campus Facilities</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className={`block font-bold ${theme.textMuted} uppercase text-[10px]`}>Notice Excerpt / Body</label>
                  <span className={`text-[10px] ${theme.textMuted}`}>Can be rough or shorthand notes</span>
                </div>
                <textarea 
                  rows={4}
                  required
                  placeholder="e.g. fest rehearsal tomorrow 4pm in aud 2 all dancers bring id card..."
                  value={newNotice.excerpt}
                  onChange={(e) => setNewNotice({ ...newNotice, excerpt: e.target.value })}
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} focus:outline-none resize-none`}
                />
              </div>
            </div>

            <div className={`border-t-2 ${theme.border} pt-4`}>
              <button 
                type="submit"
                disabled={pendingAction === 'create-notice' || isReformattingNotice}
                className={`w-full bg-[#E11D48] text-white font-black text-xs py-2.5 rounded-xl border-2 border-black ${theme.shadowSm} hover:bg-[#881337] disabled:opacity-50`}
              >
                {pendingAction === 'create-notice' ? 'Publishing...' : 'Publish Notice'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD NEW API KEY / SECRET NOTE */}
      {showAddKeyModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateApiKey} className={`${theme.cardBg} border-2 ${theme.border} rounded-2xl max-w-md w-full p-6 ${theme.shadow} space-y-4`}>
            <div className={`flex items-center justify-between border-b-2 ${theme.itemBorder} pb-3`}>
              <h2 className="text-lg font-black font-arc-display flex items-center gap-2">
                <Key className="w-5 h-5 text-[#E11D48]" />
                Store API Key / Secret Note
              </h2>
              <button type="button" onClick={() => setShowAddKeyModal(false)} className={`${theme.textMuted} hover:${theme.textPrimary} font-black`}>✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>Key / Service Label</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Cloudinary API Secret, Supabase Anon Key, Resend API" 
                  value={newKeyForm.label}
                  onChange={(e) => setNewKeyForm({ ...newKeyForm, label: e.target.value })}
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} focus:outline-none`}
                />
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>Category</label>
                <select 
                  value={newKeyForm.category}
                  onChange={(e) => setNewKeyForm({ ...newKeyForm, category: e.target.value })}
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} focus:outline-none`}
                >
                  <option value="Database">Database (Supabase / Postgres)</option>
                  <option value="Storage">Storage & CDN (Cloudinary / S3)</option>
                  <option value="Payments">Payments (Razorpay / Stripe)</option>
                  <option value="Social & Meta">Social (Meta, Instagram, Twitter)</option>
                  <option value="Google & Forms">Google Forms & Workspace</option>
                  <option value="Secret Note">General Secret Note / Token</option>
                </select>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${theme.textMuted} uppercase text-[10px]`}>API Key / Secret Token</label>
                <textarea 
                  rows={3}
                  required
                  placeholder="Paste your private key, secret token, or credential JSON here..."
                  value={newKeyForm.key_value}
                  onChange={(e) => setNewKeyForm({ ...newKeyForm, key_value: e.target.value })}
                  className={`w-full border-2 ${theme.border} rounded-xl p-2.5 ${theme.inputBg} font-mono focus:outline-none resize-none`}
                />
              </div>
            </div>

            <div className={`border-t-2 ${theme.border} pt-4 flex gap-2`}>
              <button 
                type="submit"
                disabled={pendingAction === 'create-key'}
                className={`w-full bg-[#E11D48] text-white font-black text-xs py-2.5 rounded-xl border-2 border-black ${theme.shadowSm} hover:bg-[#881337] flex items-center justify-center gap-2 disabled:opacity-50`}
              >
                <Plus className="w-4 h-4" />
                <span>{pendingAction === 'create-key' ? 'Encrypting...' : 'Encrypt & Save Secret'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}
