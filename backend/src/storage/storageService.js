import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

/**
 * Ensures all 4 local bucket directories exist on disk when STORAGE_MODE=local.
 */
export function ensureLocalBucketDirs() {
  if (env.storageMode !== 'local') return;
  for (const bucket of Object.values(env.storageBuckets)) {
    fs.mkdirSync(path.join(env.localBucketDir, bucket), { recursive: true });
  }
}

function signLocalDownload({ bucket, storagePath, filename, expires }) {
  const payload = `${bucket}|${storagePath}|${filename}|${expires}`;
  return crypto.createHmac('sha256', env.localAuthSecret).update(payload).digest('hex');
}

export function verifyLocalDownloadSignature({ bucket, storagePath, filename, expires, sig }) {
  if (!expires || Date.now() > Number(expires)) return false;
  const expected = signLocalDownload({ bucket, storagePath, filename, expires });
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(sig || '')));
  } catch {
    return false;
  }
}

export function resolveSafeBucketPath(bucket, relativePath) {
  const bucketRoot = path.resolve(env.localBucketDir, bucket);
  const fullPath = path.resolve(bucketRoot, relativePath);
  if (!fullPath.startsWith(bucketRoot + path.sep)) {
    throw Object.assign(new Error('Invalid storage path.'), { status: 400 });
  }
  return fullPath;
}

export async function uploadObject({ bucket, storagePath, buffer, contentType, baseUrl, dbClient }) {
  if (env.storageMode === 'local') {
    ensureLocalBucketDirs();
    const fullPath = resolveSafeBucketPath(bucket, storagePath);
    await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.promises.writeFile(fullPath, buffer);

    const fileUrl =
      bucket !== env.storageBuckets.RESUMES
        ? `${baseUrl}/uploads/${bucket}/${storagePath.replace(/\\/g, '/')}`
        : '';

    return { fileUrl, storagePath };
  }

  const { error: uploadErr } = await dbClient.storage.from(bucket).upload(storagePath, buffer, {
    contentType,
    cacheControl: '3600',
    upsert: false
  });

  if (uploadErr) {
    throw Object.assign(new Error(uploadErr.message || 'Storage upload failed.'), { status: 400 });
  }

  let fileUrl = '';
  if (bucket !== env.storageBuckets.RESUMES) {
    const { data: pub } = dbClient.storage.from(bucket).getPublicUrl(storagePath);
    fileUrl = pub?.publicUrl || '';
  }

  return { fileUrl, storagePath };
}

export async function createSignedDownloadUrl({ bucket, storagePath, filename, inline = true, baseUrl, dbClient }) {
  if (env.storageMode === 'local') {
    const fullPath = resolveSafeBucketPath(bucket, storagePath);
    if (!fs.existsSync(fullPath)) {
      throw Object.assign(new Error('Requested file not found in local bucket.'), { status: 404 });
    }
    const expires = Date.now() + 5 * 60 * 1000;
    const safeFilename = filename || 'resume.pdf';
    const sig = signLocalDownload({ bucket, storagePath, filename: safeFilename, expires });
    const qs = new URLSearchParams({
      bucket,
      path: storagePath,
      filename: safeFilename,
      inline: inline ? '1' : '0',
      expires: String(expires),
      sig
    });
    return `${baseUrl}/api/v1/storage/local-download?${qs.toString()}`;
  }

  const options = inline ? {} : { download: filename || 'resume.pdf' };
  const { data, error } = await dbClient.storage
    .from(bucket)
    .createSignedUrl(storagePath, 300, options);

  if (error || !data?.signedUrl) {
    throw Object.assign(new Error(error?.message || 'Failed to generate signed download URL.'), {
      status: 400
    });
  }

  return data.signedUrl;
}
