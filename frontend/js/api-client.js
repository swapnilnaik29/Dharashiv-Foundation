/**
 * Dharashiv Foundation - Backend API Client
 * Sends authenticated requests with Supabase JWT (or Local Testing token) to the Express backend.
 */

import { CONFIG } from './config.js';
import { getSupabase } from './supabase-client.js';

export const LOCAL_TOKEN_KEY = 'dharashiv_local_token';

export async function getAccessToken() {
  if (typeof localStorage !== 'undefined') {
    const localToken = localStorage.getItem(LOCAL_TOKEN_KEY);
    if (localToken) return localToken;
  }

  const supabase = await getSupabase();
  if (supabase.isMock) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || null;
}

export async function apiRequest(path, { method = 'GET', body, isFormData = false, skipAuth = false } = {}) {
  const headers = {};

  if (!skipAuth) {
    const token = await getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const baseUrl = CONFIG.API_BASE_URL.replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error(
      'API_BASE_URL is not configured. Set API_BASE_URL in Vercel Environment Variables or frontend/.env.'
    );
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`;

  let response;
  try {
    response = await fetch(`${baseUrl}${cleanPath}`, {
      method,
      headers,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error(
      `Unable to reach backend server (${baseUrl}). Ensure the backend is running and reachable.`
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new Error(data?.error || data?.message || `API error (${response.status})`);
  }

  return data;
}
