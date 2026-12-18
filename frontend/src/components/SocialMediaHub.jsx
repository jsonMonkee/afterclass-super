'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AtSign,
  BriefcaseBusiness,
  Camera,
  Check,
  CheckCircle2,
  Clock3,
  ExternalLink,
  ImagePlus,
  Info,
  LoaderCircle,
  MessageSquareText,
  RefreshCw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

import { uploadImage } from '../lib/uploadImage';
import { useApiFetch } from './AppProviders';

const TEXT_PLATFORMS = [
  { id: 'twitter', label: 'X / Twitter', short: 'X', icon: AtSign, limit: 280, accent: 'bg-[#111111] text-white' },
  { id: 'threads', label: 'Threads', short: 'TH', icon: MessageSquareText, limit: 500, accent: 'bg-[#18181B] text-white' },
  { id: 'linkedin', label: 'LinkedIn', short: 'in', icon: BriefcaseBusiness, limit: 3000, accent: 'bg-[#0A66C2] text-white' },
  { id: 'reddit', label: 'Reddit', short: 'R', icon: MessageSquareText, limit: 40000, accent: 'bg-[#FF4500] text-white' },
];

const ALL_PLATFORMS = [
  { id: 'instagram', label: 'Instagram', icon: Camera, accent: 'bg-[#D62976] text-white' },
  ...TEXT_PLATFORMS.map(({ id, label, icon, accent }) => ({ id, label, icon, accent })),
];

const PLATFORM_SETUP_GUIDES = {
  instagram: {
    envVars: ['INSTAGRAM_ACCESS_TOKEN', 'INSTAGRAM_USER_ID'],
    steps: [
      'Create a Meta Developer App with Instagram Graph API enabled.',
      'Connect your Instagram Business/Creator account to a Facebook Page.',
      'Generate a long-lived User/Page Access Token and copy your IG User ID.',
      'Add both variables to backend/.env and restart the backend.',
    ],
  },
  twitter: {
    envVars: ['X_API_KEY', 'X_API_SECRET', 'X_ACCESS_TOKEN', 'X_ACCESS_TOKEN_SECRET'],
    steps: [
      'Open the X Developer Portal and create a Project + App with Read & Write permissions.',
      'Generate Consumer Keys and OAuth 1.0a User Access Token & Secret.',
      'Add all four keys to backend/.env and restart the backend.',
    ],
  },
  threads: {
    envVars: ['THREADS_ACCESS_TOKEN', 'THREADS_USER_ID'],
    steps: [
      'Enable the Threads API product in your Meta Developer App.',
      'Authorize with threads_basic and threads_content_publish scopes.',
      'Add THREADS_ACCESS_TOKEN and THREADS_USER_ID to backend/.env.',
    ],
  },
  linkedin: {
    envVars: ['LINKEDIN_ACCESS_TOKEN', 'LINKEDIN_AUTHOR_URN'],
    steps: [
      'Create a LinkedIn Developer App and request "Share on LinkedIn" + "Sign In with LinkedIn".',
      'Generate an OAuth 2.0 token with w_member_social or w_organization_social.',
      'Set LINKEDIN_AUTHOR_URN (e.g. urn:li:person:... or urn:li:organization:...) in backend/.env.',
    ],
  },
  reddit: {
    envVars: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET', 'REDDIT_USERNAME', 'REDDIT_PASSWORD'],
    steps: [
      'Go to reddit.com/prefs/apps and create a "script" application.',
      'Copy the Client ID and Client Secret.',
      'Add all four Reddit variables to backend/.env and restart the backend.',
    ],
  },
};

async function readResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.detail || 'The request could not be completed.');
  }
  return data;
}

function formatDate(value) {
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function SocialMediaHub({ darkMode, initialEvent = null }) {
  const apiFetch = useApiFetch();
  const [capabilities, setCapabilities] = useState(null);
  const [metrics, setMetrics] = useState({});
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [authState, setAuthState] = useState('loading');
  const [text, setText] = useState('');
  const [selected, setSelected] = useState(['twitter', 'threads', 'linkedin']);
  const [redditTitle, setRedditTitle] = useState('');
  const [subreddit, setSubreddit] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishResult, setPublishResult] = useState(null);
  const [instagramCaption, setInstagramCaption] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [remoteImageUrl, setRemoteImageUrl] = useState('');
  const [syncingInstagram, setSyncingInstagram] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [instagramBusy, setInstagramBusy] = useState(false);
  const [instagramError, setInstagramError] = useState('');
  const [instagramResult, setInstagramResult] = useState(null);
  const [configPlatform, setConfigPlatform] = useState(null);
  const [envValues, setEnvValues] = useState({});
  const [savedEnv, setSavedEnv] = useState(false);
  const imageInputRef = useRef(null);

  const theme = {
    page: darkMode ? 'bg-[#0d0407]' : 'bg-[#FFFDF5]',
    card: darkMode ? 'bg-[#180a11]' : 'bg-white',
    subtle: darkMode ? 'bg-[#250f1b]' : 'bg-[#FFF8F7]',
    text: darkMode ? 'text-[#FFFDF5]' : 'text-[#140508]',
    muted: darkMode ? 'text-[#D8BFC6]' : 'text-[#65545A]',
    border: darkMode ? 'border-[#E11D48]/50' : 'border-black',
    line: darkMode ? 'border-[#E11D48]/25' : 'border-black/15',
    input: darkMode ? 'bg-[#250f1b] text-white placeholder-[#B99AA5]' : 'bg-white text-black placeholder-[#786A6F]',
    shadow: darkMode ? 'shadow-[4px_4px_0_0_#E11D48]' : 'shadow-[4px_4px_0_0_#000]',
  };

  const loadHistory = useCallback(async () => {
    const response = await apiFetch('/api/v1/socials/publications', { cache: 'no-store' });
    const data = await readResponse(response);
    if (data.success) setPublications(data.publications || []);
  }, [apiFetch]);

  const loadHub = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setLoadError('');
    try {
      const [capabilityResponse, metricResponse, sessionResponse] = await Promise.all([
        apiFetch('/api/v1/socials/capabilities', { cache: 'no-store' }),
        apiFetch('/api/v1/socials/metrics', { cache: 'no-store' }),
        apiFetch('/api/auth/session', { cache: 'no-store' }),
      ]);
      const [capabilityData, metricData, sessionData] = await Promise.all([
        readResponse(capabilityResponse),
        readResponse(metricResponse),
        readResponse(sessionResponse),
      ]);
      setCapabilities(capabilityData);
      setMetrics(metricData.socials || {});
      const authenticated = sessionData.authenticated && sessionData.user?.role === 'superadmin';
      setAuthState(authenticated ? 'authenticated' : 'anonymous');
      if (authenticated) await loadHistory();
    } catch (error) {
      setLoadError(error.message || 'Could not load the Social Media Hub.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadHistory, apiFetch]);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  useEffect(() => {
    if (!initialEvent) return;
    const caption = `${initialEvent.title} · ${initialEvent.date} · ${initialEvent.location}`;
    setText(caption);
    setInstagramCaption(caption);
    setRemoteImageUrl(initialEvent.image || '');
    setSelected(['twitter', 'threads', 'linkedin']);
  }, [initialEvent?.id]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview('');
      return undefined;
    }
    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [imageFile]);

  const selectedLimit = selected.length ? Math.min(...selected.map(id => TEXT_PLATFORMS.find(platform => platform.id === id)?.limit || 3000)) : 3000;
  const hasDemoPlatform = capabilities && Object.values(capabilities.platforms).some(platform => platform.mode === 'demo');
  const hasLivePlatform = capabilities && Object.values(capabilities.platforms).some(platform => platform.mode === 'live');
  const canPublish = authState === 'authenticated';

  const togglePlatform = (platform) => {
    setSelected(current => current.includes(platform) ? current.filter(item => item !== platform) : [...current, platform]);
    setPublishResult(null);
    setPublishError('');
  };

  const handlePublish = async (event) => {
    event.preventDefault();
    setPublishError('');
    setPublishResult(null);
    if (!text.trim()) return setPublishError('Write a post before publishing.');
    if (!selected.length) return setPublishError('Select at least one platform.');
    if (selected.includes('reddit') && (!redditTitle.trim() || !subreddit.trim())) {
      return setPublishError('Reddit needs both a title and a subreddit.');
    }
    setPublishing(true);
    try {
      const response = await apiFetch('/api/v1/socials/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          platforms: selected,
          reddit_title: redditTitle.trim() || null,
          subreddit: subreddit.trim() || null,
          client_request_id: crypto.randomUUID(),
        }),
      });
      const data = await readResponse(response);
      setPublishResult(data);
      if (data.status === 'success') {
        setText('');
        setRedditTitle('');
      }
      await loadHistory();
    } catch (error) {
      setPublishError(error.message || 'Publishing failed. Your draft is still here.');
    } finally {
      setPublishing(false);
    }
  };

  const selectImage = (event) => {
    const file = event.target.files?.[0];
    setInstagramError('');
    setInstagramResult(null);
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setInstagramError('Choose a JPG, PNG, or WebP image.');
      event.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setInstagramError('The image must be 10 MB or smaller.');
      event.target.value = '';
      return;
    }
    setImageFile(file);
  };

  const handleInstagramPublish = async (event) => {
    event.preventDefault();
    setInstagramError('');
    setInstagramResult(null);
    if (!imageFile && !remoteImageUrl) return setInstagramError('Choose an image for Instagram.');
    setInstagramBusy(true);
    try {
      const imageUrl = imageFile ? await uploadImage(imageFile, 'social', { apiFetch }) : remoteImageUrl;
      const response = await apiFetch('/api/v1/socials/instagram/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption: instagramCaption.trim(), image_url: imageUrl, client_request_id: crypto.randomUUID() }),
      });
      const data = await readResponse(response);
      setInstagramResult(data);
      if (data.status === 'success') {
        setImageFile(null);
        setRemoteImageUrl('');
        setInstagramCaption('');
        if (imageInputRef.current) imageInputRef.current.value = '';
      }
      await loadHistory();
    } catch (error) {
      setInstagramError(error.message || 'Instagram publishing failed. Please try again.');
    } finally {
      setInstagramBusy(false);
    }
  };

  const syncInstagramPosts = async () => {
    setSyncingInstagram(true); setSyncError('');
    try {
      const response = await apiFetch('/api/v1/socials/posts/sync', { method: 'POST' });
      const data = await readResponse(response);
      if (Array.isArray(data.posts)) setPublications(data.posts);
      else if (Array.isArray(data.data)) setPublications(data.data);
    } catch (error) { setSyncError(error.message || 'Instagram sync is not available.'); }
    finally { setSyncingInstagram(false); }
  };

  const renderResult = (result, compact = false) => {
    if (!result) return null;
    const successful = result.results?.filter(item => item.status === 'published').length || 0;
    const failed = result.results?.filter(item => item.status === 'failed').length || 0;
    return (
      <div className={`border-2 ${result.status === 'failed' ? 'border-red-600' : 'border-emerald-600'} ${theme.card} rounded-2xl p-4 space-y-3`} role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          {result.status === 'failed' ? <AlertCircle className="w-5 h-5 text-red-600 shrink-0" /> : <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
          <div className="min-w-0">
            <p className={`font-black text-sm ${theme.text}`}>
              {result.mode === 'demo' ? 'Test publish completed — nothing was sent live' : result.status === 'success' ? 'Published successfully' : 'Publishing finished with errors'}
            </p>
            <p className={`text-xs ${theme.muted} mt-1`}>{successful} published · {failed} failed{result.mode === 'mixed' ? ' · live and test platforms' : ''}</p>
          </div>
        </div>
        {!compact && (
          <div className={`divide-y ${theme.line} border-t ${theme.line}`}>
            {result.results?.map(item => (
              <div key={item.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="min-w-0">
                  <span className={`font-bold text-sm ${theme.text}`}>{ALL_PLATFORMS.find(platform => platform.id === item.platform)?.label || item.platform}</span>
                  <span className={`ml-2 text-[11px] font-bold uppercase ${item.mode === 'demo' ? 'text-amber-700' : 'text-[#E11D48]'}`}>{item.mode}</span>
                  {item.error && <p className="text-xs text-red-600 mt-1 break-words">{item.error}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs font-bold ${item.status === 'published' ? 'text-emerald-700' : 'text-red-600'}`}>{item.status}</span>
                  {item.permalink && <a href={item.permalink} target="_blank" rel="noreferrer" aria-label={`Open ${item.platform} post`} className="p-2 rounded-lg border ${theme.border}"><ExternalLink className="w-4 h-4" /></a>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return <div className={`min-h-80 flex items-center justify-center ${theme.card} border-2 ${theme.border} rounded-2xl`}><LoaderCircle className="w-7 h-7 animate-spin text-[#E11D48]" /><span className={`ml-3 font-bold ${theme.text}`}>Loading Social Media Hub…</span></div>;
  }

  return (
    <div className="space-y-6 min-w-0">
      <div className={`${theme.card} border-2 ${theme.border} rounded-2xl p-5 sm:p-6 ${theme.shadow}`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-black font-arc-display uppercase tracking-tight">Social Media Hub</h1>
            <p className={`text-sm ${theme.muted} mt-2 max-w-2xl`}>Write once and publish to X, Threads, LinkedIn, and Reddit. Instagram stays separate because it needs an image.</p>
          </div>
          <button type="button" onClick={() => loadHub(true)} disabled={refreshing} className={`min-h-11 inline-flex items-center justify-center gap-2 px-4 rounded-xl border-2 ${theme.border} ${theme.card} font-black text-sm disabled:opacity-50`}>
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh status
          </button>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border ${theme.border} text-xs font-black ${hasDemoPlatform ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-900'}`}>
            <span className={`w-2 h-2 rounded-full ${hasDemoPlatform ? 'bg-amber-500' : 'bg-emerald-500'}`} />
            {hasDemoPlatform && hasLivePlatform ? 'Mixed live + test mode' : hasDemoPlatform ? 'Test mode · no live posts sent' : 'Live API mode'}
          </span>
          <span className={`text-xs font-bold ${theme.muted}`}>{capabilities?.environment || 'Local'} environment</span>
        </div>
        {authState !== 'authenticated' && (
          <div className="mt-4 p-4 rounded-xl border-2 border-amber-600 bg-amber-50 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm font-bold">Sign in with the Superadmin / Dev role to publish or view history.</p>
            <Link href="/login?role=superadmin" className="min-h-11 inline-flex items-center justify-center px-4 rounded-xl bg-[#E11D48] text-white font-black text-sm border-2 border-black">Open login</Link>
          </div>
        )}
        {loadError && <p className="mt-4 text-sm font-bold text-red-600" role="alert">{loadError}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
        {ALL_PLATFORMS.map(platform => {
          const Icon = platform.icon;
          const config = capabilities?.platforms?.[platform.id];
          const metric = metrics[platform.id];
          return (
            <article
              key={platform.id}
              onClick={() => setConfigPlatform(platform)}
              className={`@container/platform ${theme.card} border-2 ${theme.border} rounded-2xl p-4 sm:p-5 min-w-0 flex flex-col cursor-pointer hover:-translate-y-0.5 transition-transform`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-11 h-11 shrink-0 rounded-xl border border-black/20 flex items-center justify-center ${platform.accent}`}><Icon className="w-5 h-5" strokeWidth={2.2} /></span>
                  <div className="min-w-0">
                    <h2 className={`font-black text-sm sm:text-base leading-tight ${theme.text}`}>{platform.label}</h2>
                    <p className={`text-[11px] sm:text-xs ${theme.muted} break-all leading-snug`}>{metric?.handle || 'Account not linked'}</p>
                  </div>
                </div>
                <span className={`shrink-0 text-[10px] font-black uppercase px-2 py-1 rounded-lg border ${config?.mode === 'live' ? 'bg-emerald-50 text-emerald-800 border-emerald-600' : config?.mode === 'demo' ? 'bg-amber-50 text-amber-900 border-amber-600' : 'bg-neutral-100 text-neutral-700 border-neutral-400'}`}>
                  {config?.mode === 'live' ? 'Live API' : config?.mode === 'demo' ? 'Test mode' : 'Setup needed'}
                </span>
              </div>
              <div className={`grid grid-cols-2 gap-3 mt-5 pt-4 border-t ${theme.line}`}>
                <div className="min-w-0"><p className={`text-[clamp(1rem,8cqi,1.25rem)] font-black tabular-nums leading-tight break-words ${theme.text}`}>{metric?.followers || '—'}</p><p className={`text-[10px] sm:text-[11px] font-bold uppercase leading-snug ${theme.muted}`}>{platform.id === 'linkedin' ? 'Connections' : 'Followers'}</p></div>
                <div className="min-w-0"><p className={`text-[clamp(1rem,8cqi,1.25rem)] font-black tabular-nums leading-tight break-words ${theme.text}`}>{metric?.engagement || '—'}</p><p className={`text-[10px] sm:text-[11px] font-bold uppercase leading-snug ${theme.muted}`}>Engagement</p></div>
              </div>
            </article>
          );
        })}
      </div>

      <form onSubmit={handlePublish} className={`${theme.card} border-2 ${theme.border} rounded-2xl overflow-hidden ${theme.shadow}`}>
        <div className="p-5 sm:p-6 border-b-2 ${theme.line}">
          <h2 className="text-xl sm:text-2xl font-black font-arc-display uppercase">Multi-platform composer</h2>
          <p className={`text-sm ${theme.muted} mt-1`}>Select channels, write one post, and review each platform result.</p>
        </div>
        <div className="grid lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
          <div className="p-5 sm:p-6 space-y-5 min-w-0">
            <fieldset>
              <legend className={`font-black text-sm ${theme.text} mb-3`}>Publish to</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TEXT_PLATFORMS.map(platform => {
                  const checked = selected.includes(platform.id);
                  return (
                    <button key={platform.id} type="button" aria-pressed={checked} onClick={() => togglePlatform(platform.id)} className={`min-h-12 px-4 rounded-xl border-2 flex items-center justify-between gap-3 text-left font-black transition-colors ${checked ? 'bg-[#E11D48] text-white border-black' : `${theme.card} ${theme.text} ${theme.border}`}`}>
                      <span>{platform.label}</span>
                      <span className={`w-5 h-5 rounded border-2 flex items-center justify-center ${checked ? 'bg-white text-[#E11D48] border-white' : 'border-current'}`}>{checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <div>
              <div className="flex items-center justify-between gap-3 mb-2">
                <label htmlFor="social-post" className={`font-black text-sm ${theme.text}`}>Post text</label>
                <span className={`text-xs font-bold tabular-nums ${text.length > selectedLimit ? 'text-red-600' : theme.muted}`}>{text.length} / {selectedLimit}</span>
              </div>
              <textarea id="social-post" value={text} onChange={event => { setText(event.target.value); setPublishResult(null); setPublishError(''); }} rows={9} maxLength={selectedLimit} placeholder="What is happening on campus?" className={`w-full min-h-44 text-base border-2 ${theme.border} rounded-xl p-4 ${theme.input} focus:outline-none focus:ring-2 focus:ring-[#E11D48] resize-y`} />
            </div>
            {publishError && <p className="text-sm font-bold text-red-600" role="alert">{publishError}</p>}
            {renderResult(publishResult, true)}
          </div>
          <aside className={`p-5 sm:p-6 border-t lg:border-t-0 lg:border-l-2 ${theme.line} ${theme.subtle} space-y-5 min-w-0`}>
            {selected.includes('reddit') && (
              <div className="space-y-4">
                <h3 className={`font-black ${theme.text} flex items-center gap-2`}><MessageSquareText className="w-4 h-4 text-[#FF4500]" /> Reddit options</h3>
                <div>
                  <label htmlFor="reddit-title" className={`block text-xs font-black uppercase ${theme.muted} mb-2`}>Post title</label>
                  <input id="reddit-title" value={redditTitle} onChange={event => setRedditTitle(event.target.value)} maxLength={300} placeholder="A clear title for Reddit" className={`w-full min-h-12 text-base border-2 ${theme.border} rounded-xl px-3 ${theme.input} focus:outline-none focus:ring-2 focus:ring-[#E11D48]`} />
                </div>
                <div>
                  <label htmlFor="subreddit" className={`block text-xs font-black uppercase ${theme.muted} mb-2`}>Subreddit</label>
                  <div className={`flex min-h-12 items-center border-2 ${theme.border} rounded-xl ${theme.input} focus-within:ring-2 focus-within:ring-[#E11D48]`}><span className="pl-3 font-bold">r/</span><input id="subreddit" value={subreddit} onChange={event => setSubreddit(event.target.value)} maxLength={100} placeholder="amityuniversity" className="w-full min-w-0 bg-transparent px-2 py-3 text-base outline-none" /></div>
                </div>
              </div>
            )}
            <div className={`border-2 ${theme.line} rounded-xl p-4 space-y-3`}>
              <h3 className={`font-black text-sm ${theme.text}`}>Before you publish</h3>
              {selected.map(id => {
                const platform = TEXT_PLATFORMS.find(item => item.id === id);
                const mode = capabilities?.platforms?.[id]?.mode;
                return <div key={id} className={`flex items-center justify-between gap-3 text-xs ${theme.muted}`}><span className="font-bold">{platform?.label}</span><span className={mode === 'live' ? 'text-emerald-700 font-black' : 'text-amber-700 font-black'}>{mode === 'live' ? 'Live API' : mode === 'demo' ? 'Test only' : 'Unavailable'}</span></div>;
              })}
            </div>
            <button type="submit" disabled={publishing || !canPublish} className="w-full min-h-12 px-5 rounded-xl bg-[#E11D48] text-white border-2 border-black shadow-[3px_3px_0_0_#000] hover:bg-[#881337] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-black">
              {publishing ? <LoaderCircle className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}{publishing ? 'Publishing…' : `Publish to ${selected.length || 0} platform${selected.length === 1 ? '' : 's'}`}
            </button>
            <p className={`text-xs ${theme.muted} leading-relaxed`}>Test mode validates and saves the full workflow without contacting social platforms. Live mode uses server-side credentials only.</p>
          </aside>
        </div>
      </form>

      <form onSubmit={handleInstagramPublish} className={`${theme.card} border-2 ${theme.border} rounded-2xl overflow-hidden ${theme.shadow}`}>
        <div className="p-5 sm:p-6 border-b-2 ${theme.line} flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0"><h2 className="text-xl sm:text-2xl font-black font-arc-display uppercase flex items-center gap-2"><Camera className="w-6 h-6 shrink-0 text-[#D62976]" /> <span>Instagram image post</span></h2><p className={`text-sm ${theme.muted} mt-1`}>Upload one JPG, PNG, or WebP image and add a caption.</p></div>
          <span className={`self-start text-xs font-black uppercase px-3 py-2 rounded-xl border ${capabilities?.platforms?.instagram?.mode === 'live' ? 'bg-emerald-50 text-emerald-800 border-emerald-600' : 'bg-amber-50 text-amber-900 border-amber-600'}`}>{capabilities?.platforms?.instagram?.mode === 'live' ? 'Live API' : 'Test mode'}</span>
        </div>
        <div className="grid lg:grid-cols-2">
          <div className="p-5 sm:p-6 min-w-0">
            <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={selectImage} className="sr-only" id="instagram-image" />
            {(imagePreview || remoteImageUrl) ? (
              <div className="relative rounded-xl overflow-hidden border-2 ${theme.border} bg-neutral-100 aspect-square max-h-96">
                <img src={imagePreview || remoteImageUrl} alt="Instagram post preview" className="w-full h-full object-cover" />
                <button type="button" onClick={() => { setImageFile(null); setRemoteImageUrl(''); if (imageInputRef.current) imageInputRef.current.value = ''; }} aria-label="Remove selected image" className="absolute top-3 right-3 min-h-11 min-w-11 p-3 rounded-xl bg-white text-black border-2 border-black shadow-[2px_2px_0_0_#000]"><Trash2 className="w-5 h-5" /></button>
              </div>
            ) : (
              <label htmlFor="instagram-image" className={`min-h-64 sm:min-h-80 border-2 border-dashed ${theme.border} rounded-xl ${theme.subtle} flex flex-col items-center justify-center text-center p-6 cursor-pointer`}>
                <ImagePlus className={`w-10 h-10 mb-3 ${theme.muted}`} /><span className={`font-black ${theme.text}`}>Choose an image</span><span className={`text-sm ${theme.muted} mt-2`}>JPG, PNG, or WebP · up to 10 MB</span>
              </label>
            )}
          </div>
          <div className="p-5 sm:p-6 border-t lg:border-t-0 lg:border-l-2 ${theme.line} flex flex-col min-w-0">
            <label htmlFor="instagram-caption" className={`font-black text-sm ${theme.text}`}>Caption</label>
            <textarea id="instagram-caption" value={instagramCaption} onChange={event => setInstagramCaption(event.target.value)} maxLength={2200} rows={8} placeholder="Write the Instagram caption…" className={`mt-2 w-full flex-1 min-h-40 text-base border-2 ${theme.border} rounded-xl p-4 ${theme.input} focus:outline-none focus:ring-2 focus:ring-[#E11D48] resize-y`} />
            <p className={`text-xs font-bold mt-2 ${theme.muted}`}>{instagramCaption.length} / 2200</p>
            {instagramError && <p className="text-sm font-bold text-red-600 mt-3" role="alert">{instagramError}</p>}
            {renderResult(instagramResult, true)}
            <button type="submit" disabled={instagramBusy || !canPublish} className="mt-5 w-full min-h-12 px-5 rounded-xl bg-[#D62976] text-white border-2 border-black shadow-[3px_3px_0_0_#000] hover:brightness-90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-black">
              {instagramBusy ? <LoaderCircle className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}{instagramBusy ? 'Uploading & publishing…' : 'Publish Instagram image'}
            </button>
          </div>
        </div>
      </form>

      <section className={`${theme.card} border-2 ${theme.border} rounded-2xl overflow-hidden`}>
        <div className="p-5 sm:p-6 border-b-2 ${theme.line} flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black font-arc-display uppercase">Publication history</h2><p className={`text-sm ${theme.muted} mt-1`}>Saved publishing results across all platforms.</p>{syncError && <p role="alert" className="mt-2 text-xs font-bold text-red-600">{syncError}</p>}</div><div className="flex items-center gap-2"><button type="button" onClick={syncInstagramPosts} disabled={syncingInstagram} className="inline-flex items-center gap-2 rounded-lg border-2 border-black px-3 py-2 text-xs font-black disabled:opacity-60"><RefreshCw className={`h-4 w-4 ${syncingInstagram ? 'animate-spin' : ''}`} />{syncingInstagram ? 'Syncing…' : 'Sync Instagram Posts'}</button><Clock3 className={`w-6 h-6 shrink-0 ${theme.muted}`} /></div></div>
        {publications.length === 0 ? (
          <div className="p-8 text-center"><Send className={`w-8 h-8 mx-auto mb-3 ${theme.muted}`} /><p className={`font-bold ${theme.text}`}>No publications yet.</p><p className={`text-sm ${theme.muted} mt-1`}>Your test and live publish results will appear here.</p></div>
        ) : (
          <div className={`divide-y ${theme.line}`}>
            {publications.map(item => (
              <article key={item.id} className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-3 min-w-0">
                <div className="lg:w-36 shrink-0"><p className={`font-black text-sm ${theme.text}`}>{ALL_PLATFORMS.find(platform => platform.id === item.platform)?.label || item.platform}</p><p className={`text-xs ${theme.muted}`}>{formatDate(item.created_at)}</p></div>
                <p className={`flex-1 min-w-0 text-sm ${theme.text} line-clamp-2 break-words`}>{item.content || '(No caption)'}</p>
                <div className="flex items-center gap-2 shrink-0 flex-wrap"><span className={`text-[10px] font-black uppercase px-2 py-1 rounded border ${item.mode === 'demo' ? 'bg-amber-50 text-amber-900 border-amber-600' : 'bg-emerald-50 text-emerald-900 border-emerald-600'}`}>{item.mode}</span><span className={`text-xs font-black ${item.status === 'published' ? 'text-emerald-700' : 'text-red-600'}`}>{item.status}</span>{item.permalink && <a href={item.permalink} target="_blank" rel="noreferrer" aria-label={`Open ${item.platform} post`} className="p-2 rounded-lg border ${theme.border}"><ExternalLink className="w-4 h-4" /></a>}</div>
              </article>
            ))}
          </div>
        )}
      </section>

      {capabilities && Object.values(capabilities.platforms).some(platform => !platform.configured) && (
        <details className={`${theme.subtle} border-2 ${theme.line} rounded-2xl p-5`}>
          <summary className={`cursor-pointer font-black ${theme.text} flex items-center gap-2`}><Info className="w-5 h-5 text-[#E11D48]" /> Connect real platform APIs</summary>
          <p className={`text-sm ${theme.muted} mt-3`}>Add these server-side values to <code>backend/.env</code>, restart the backend, and refresh. Tokens are never exposed to the browser.</p>
          <div className="mt-4 space-y-3">
            {ALL_PLATFORMS.filter(platform => !capabilities.platforms[platform.id]?.configured).map(platform => <div key={platform.id} className={`border-t ${theme.line} pt-3`}><p className={`font-black text-sm ${theme.text}`}>{platform.label}</p><code className={`text-xs ${theme.muted} break-all`}>{capabilities.platforms[platform.id]?.requiredEnv.join(' · ')}</code></div>)}
          </div>
        </details>
      )}
      {/* Right Slide-Over Configuration Sidebar */}
      {configPlatform && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs" onClick={() => setConfigPlatform(null)}>
          <aside
            className="w-full max-w-md bg-white text-neutral-900 h-full border-l border-neutral-200 p-6 overflow-y-auto shadow-2xl font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4 mb-5">
              <div className="flex items-center gap-3">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${configPlatform.accent}`}>
                  <configPlatform.icon className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold tracking-tight text-neutral-900">{configPlatform.label}</h3>
                  <p className="text-xs text-neutral-500">Environment & API Credentials</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfigPlatform(null)}
                className="p-2 rounded-lg border border-neutral-200 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 cursor-pointer transition-colors"
                aria-label="Close configuration sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-6 text-sm">
              <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-medium text-neutral-500">Connection Status</span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${
                      capabilities?.platforms?.[configPlatform.id]?.mode === 'live'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        capabilities?.platforms?.[configPlatform.id]?.mode === 'live' ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    {capabilities?.platforms?.[configPlatform.id]?.mode === 'live' ? 'Live' : 'Demo Mode'}
                  </span>
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  {capabilities?.platforms?.[configPlatform.id]?.mode === 'live'
                    ? 'Credentials are active. Posts publish directly to the platform.'
                    : 'Running locally with SQLite. Add the environment variables below to publish live.'}
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-semibold text-neutral-900">Environment Variables</p>
                  <span className="text-[11px] font-mono text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded-md">
                    backend/.env
                  </span>
                </div>
                <div className="rounded-xl border border-neutral-200 divide-y divide-neutral-200 overflow-hidden bg-white">
                  {(PLATFORM_SETUP_GUIDES[configPlatform.id]?.envVars || []).map((envVar) => (
                    <div key={envVar} className="p-3 space-y-1.5 hover:bg-neutral-50/50 transition-colors">
                      <label className="block font-mono text-[11px] font-medium text-neutral-700 select-all">
                        {envVar}
                      </label>
                      <input
                        type="password"
                        value={envValues[envVar] || ''}
                        onChange={(e) => {
                          setSavedEnv(false);
                          setEnvValues((prev) => ({ ...prev, [envVar]: e.target.value }));
                        }}
                        placeholder={`Enter ${envVar}`}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 font-mono text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 focus:border-neutral-400"
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        localStorage.setItem('afterclass_social_env', JSON.stringify(envValues));
                      } catch {}
                      setSavedEnv(true);
                      setTimeout(() => setSavedEnv(false), 2500);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-neutral-900 text-white text-xs font-medium hover:bg-neutral-800 cursor-pointer transition-colors"
                  >
                    {savedEnv ? 'Saved ✓' : 'Save Credentials'}
                  </button>
                  <span className="text-[11px] text-neutral-400">
                    Also set in backend/.env for live API
                  </span>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-neutral-900 mb-3">Setup Guide</p>
                <ol className="space-y-2.5">
                  {(PLATFORM_SETUP_GUIDES[configPlatform.id]?.steps || []).map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs text-neutral-600 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-700 font-medium text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
