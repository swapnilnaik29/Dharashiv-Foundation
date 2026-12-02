/**
 * Dharashiv Foundation - Client Configuration
 * Reads configuration exclusively from window.__ENV__ or frontend/js/env.js
 * (populated from frontend/.env locally or Vercel Environment Variables on deploy).
 */

import { ENV } from './env.js';

export const CONFIG = {
  // Supabase Auth Configuration (used for Google OAuth & Session JWT)
  SUPABASE_URL: (window.__ENV__?.SUPABASE_URL || ENV.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
  SUPABASE_ANON_KEY: (window.__ENV__?.SUPABASE_ANON_KEY || ENV.SUPABASE_ANON_KEY || '').trim(),

  // Backend API URL (AWS Elastic Beanstalk / Render / Local)
  API_BASE_URL: (
    window.__ENV__?.API_BASE_URL ||
    (typeof localStorage !== 'undefined' ? localStorage.getItem('dharashiv_api_url') : null) ||
    ENV.API_BASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, ''),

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
    return Boolean(
      this.SUPABASE_URL &&
        !this.SUPABASE_URL.includes('placeholder') &&
        !this.SUPABASE_URL.includes('your-project-ref') &&
        this.SUPABASE_ANON_KEY &&
        !this.SUPABASE_ANON_KEY.includes('placeholder') &&
        !this.SUPABASE_ANON_KEY.includes('your-supabase')
    );
  }
};
