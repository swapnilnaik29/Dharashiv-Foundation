/**
 * Generates frontend/js/env.js from Vercel/system environment variables or frontend/.env
 * Run during build: node build-env.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadDotEnv(filePath) {
  const vars = {};
  if (!fs.existsSync(filePath)) return vars;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    vars[key] = val;
  }
  return vars;
}

const fileEnv = loadDotEnv(path.join(__dirname, '.env'));

const publicEnv = {
  SUPABASE_URL:
    process.env.SUPABASE_URL || fileEnv.SUPABASE_URL || 'https://bjioyqewdtmyxzitrybr.supabase.co',
  SUPABASE_ANON_KEY:
    process.env.SUPABASE_ANON_KEY ||
    fileEnv.SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqaW95cWV3ZHRteXh6aXRyeWJyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxOTg1MTgsImV4cCI6MjExMTc3NDUxOH0.fft1y_On5XodNa7x22B6NObJFvQ0rXQRJCvR35ptjYw',
  API_BASE_URL: process.env.API_BASE_URL || fileEnv.API_BASE_URL || ''
};

const output = `// Auto-generated from frontend environment configuration\nexport const ENV = ${JSON.stringify(publicEnv, null, 2)};\n`;
fs.writeFileSync(path.join(__dirname, 'js', 'env.js'), output, 'utf8');
console.log('Generated frontend/js/env.js');
