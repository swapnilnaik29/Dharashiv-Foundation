/**
 * Dharashiv Foundation - Cloud Storage Handler
 * Routes file uploads and signed private downloads through the backend API to Supabase Storage.
 */

import { getSupabase } from './supabase-client.js';
import { apiRequest } from './api-client.js';
import { validateFile } from './validators.js';

const ALLOWED_MIME_TYPES = {
  avatar: ['image/jpeg', 'image/png', 'image/webp'],
  post_media: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  resume: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ],
  announcement_attachment: ['application/pdf', 'image/jpeg', 'image/png']
};

export async function uploadFileToStorage({ file, uploadType }) {
  const allowed = ALLOWED_MIME_TYPES[uploadType] || ALLOWED_MIME_TYPES.post_media;
  const validation = validateFile(file, allowed, 15 * 1024 * 1024);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const supabase = await getSupabase();

  if (supabase.isMock) {
    const mockUrl = URL.createObjectURL(file);
    const mockPath = `${uploadType}/local_${Date.now()}_${file.name.replace(/\s+/g, '_')}`;
    return {
      success: true,
      fileUrl: mockUrl,
      storagePath: mockPath,
      objectKey: mockPath,
      filename: file.name
    };
  }

  const formData = new FormData();
  formData.append('uploadType', uploadType);
  formData.append('file', file);

  return await apiRequest('/storage/upload', {
    method: 'POST',
    body: formData,
    isFormData: true
  });
}

// Backward compatibility alias
export const uploadFileToS3 = uploadFileToStorage;

export async function getAuthorizedDownloadUrl({ applicationId, storagePath, filename }) {
  if (!storagePath) throw new Error('Storage path not specified');

  const supabase = await getSupabase();

  if (supabase.isMock) {
    const sampleBlob = new Blob(
      [`Dharashiv Foundation - Candidate Document\nFilename: ${filename}\nDate: ${new Date().toLocaleDateString()}`],
      { type: 'application/pdf' }
    );
    return URL.createObjectURL(sampleBlob);
  }

  const res = await apiRequest('/storage/download-url', {
    method: 'POST',
    body: {
      applicationId,
      storagePath,
      filename
    }
  });

  if (!res?.downloadUrl) {
    throw new Error('Failed to generate download URL');
  }

  return res.downloadUrl;
}
