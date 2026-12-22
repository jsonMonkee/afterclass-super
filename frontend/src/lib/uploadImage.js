'use client';

import { createClient } from '@supabase/supabase-js';

let browserClient;
let browserClientKey = '';

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

async function uploadViaBackend(file, scope, options = {}) {
  const authorization = options.token ? { Authorization: `Bearer ${options.token}` } : {};
  const request = options.apiFetch || fetch;
  const contentBase64 = await readFileAsBase64(file);
  const directRes = await request('/api/uploads/direct', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authorization,
      ...(options.clubId ? { 'x-club-id': options.clubId } : {}),
      ...(options.businessId ? { 'x-business-id': options.businessId } : {})
    },
    body: JSON.stringify({ scope, fileType: file.type, contentBase64 })
  });
  const directData = await directRes.json().catch(() => ({}));
  if (!directRes.ok || !directData.success || !directData.publicUrl) {
    throw new Error(directData.error || directData.detail || 'Image upload failed. Please try again.');
  }
  return directData.publicUrl;
}

export async function uploadImage(file, scope, options = {}) {
  const authorization = options.token ? { Authorization: `Bearer ${options.token}` } : {};
  const request = options.apiFetch || fetch;
  const signResponse = await request('/api/uploads/sign', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authorization,
      ...(options.clubId ? { 'x-club-id': options.clubId } : {}),
      ...(options.businessId ? { 'x-business-id': options.businessId } : {})
    },
    body: JSON.stringify({ scope, fileType: file.type, fileSize: file.size })
  });

  const signed = await signResponse.json();
  if (!signResponse.ok || !signed.success) {
    throw new Error(signed.error || signed.detail || 'Could not prepare the upload.');
  }

  // 1. Cloudinary Direct CDN Upload (25 GB free storage, auto WebP optimization)
  if (signed.provider === 'cloudinary') {
    const formData = new FormData();
    formData.append('file', file);
    if (signed.apiKey && signed.signature && signed.timestamp) {
      formData.append('api_key', signed.apiKey);
      formData.append('timestamp', signed.timestamp);
      formData.append('signature', signed.signature);
      if (signed.folder) formData.append('folder', signed.folder);
    } else {
      formData.append('upload_preset', signed.uploadPreset);
      if (signed.folder) formData.append('folder', signed.folder);
    }

    const cloudRes = await fetch(
      `https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`,
      { method: 'POST', body: formData }
    );
    const cloudData = await cloudRes.json();
    if (!cloudRes.ok || !cloudData.secure_url) {
      throw new Error(cloudData.error?.message || 'Cloudinary upload failed.');
    }
    return cloudData.secure_url;
  }

  // 2. Development / Demo Mock Fallback
  if (signed.provider === 'mock') {
    return signed.publicUrl;
  }

  // 3. Supabase Storage Signed Upload (with backend fallback when browser credentials are missing)
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || signed.supabaseUrl;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    signed.supabaseKey;

  if (url && key && signed.path && signed.token) {
    const cacheKey = `${url}::${key}`;
    if (!browserClient || browserClientKey !== cacheKey) {
      browserClient = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
      browserClientKey = cacheKey;
    }

    const { error } = await browserClient.storage
      .from(signed.bucket)
      .uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type, upsert: false });
    if (!error) return signed.publicUrl;
  }

  return uploadViaBackend(file, scope, options);
}
