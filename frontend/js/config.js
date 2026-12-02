/**
 * Dharashiv Foundation - Client Configuration
 * Reads environment variables from frontend/js/env.js (populated from frontend/.env or Vercel env vars).
 */

import { ENV } from './env.js';

const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const envApiUrl =
  ENV.API_BASE_URL &&
  (isLocalhost ||
    (!ENV.API_BASE_URL.includes('127.0.0.1') && !ENV.API_BASE_URL.includes('localhost')))
    ? ENV.API_BASE_URL
    : '';

export const CONFIG = {
  // Supabase Auth Configuration (used for Google OAuth & Session JWT)
  SUPABASE_URL:
    window.__ENV__?.SUPABASE_URL ||
    ENV.SUPABASE_URL ||
    'https://bjioyqewdtmyxzitrybr.supabase.co',
  SUPABASE_ANON_KEY:
    window.__ENV__?.SUPABASE_ANON_KEY ||
    ENV.SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqaW95cWV3ZHRteXh6aXRyeWJyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxOTg1MTgsImV4cCI6MjExMTc3NDUxOH0.fft1y_On5XodNa7x22B6NObJFvQ0rXQRJCvR35ptjYw',

  // Backend API URL (AWS Elastic Beanstalk / Render)
  API_BASE_URL:
    window.__ENV__?.API_BASE_URL ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('dharashiv_api_url') : null) ||
    envApiUrl ||
    (isLocalhost
      ? 'http://127.0.0.1:8080/api/v1'
      : 'https://dharashiv-foundation-api.onrender.com/api/v1'),

  // Storage Buckets (managed via backend -> Supabase Storage)
  STORAGE_BUCKETS: {
    POST_MEDIA: 'post-media',
    RESUMES: 'resumes',
    AVATARS: 'avatars',
    ATTACHMENTS: 'attachments'
  },

  // Regional Information
  APP_NAME: 'Dharashiv Foundation',
  APP_TAGLINE: 'Regional Community & Business Networking Platform',
  DISTRICT: 'Dharashiv',
  TALUKAS: [
    'Dharashiv',
    'Tuljapur',
    'Omerga',
    'Paranda',
    'Bhoom',
    'Kalamb',
    'Washi',
    'Lohara'
  ],

  // Check if live Supabase is configured
  isLiveSupabaseConfigured() {
    return (
      this.SUPABASE_URL &&
      !this.SUPABASE_URL.includes('placeholder') &&
      this.SUPABASE_ANON_KEY &&
      !this.SUPABASE_ANON_KEY.includes('placeholder')
    );
  }
};
