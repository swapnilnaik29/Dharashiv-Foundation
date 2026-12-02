import { Router } from 'express';
import { getStore } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { writeRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// GET /api/v1/jobs
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const { q, taluka, location, jobType, job_type, category, limit = '50' } = req.query;
    const jobs = await store.listJobs({
      q: typeof q === 'string' ? q : '',
      taluka: location || taluka,
      jobType: jobType || job_type,
      category,
      limit: Math.min(parseInt(limit, 10) || 50, 100),
      currentUserId: req.user.id
    });
    res.json({ jobs });
  })
);

// GET /api/v1/jobs/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const job = await store.getJobById({ jobId: req.params.id, currentUserId: req.user.id });
    if (!job) return res.status(404).json({ error: 'Job not found.' });
    res.json({ job });
  })
);

// POST /api/v1/jobs
router.post(
  '/',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const {
      title,
      company_name,
      taluka,
      location,
      job_type,
      category,
      salary_range,
      description,
      requirements
    } = req.body;

    if (!title || !company_name || !location || !job_type || !description) {
      return res.status(400).json({ error: 'Title, company name, location, job type, and description are required.' });
    }

    const job = await store.createJob({
      posterId: req.user.id,
      jobData: {
        title: title.trim(),
        company_name: company_name.trim(),
        taluka: taluka ? String(taluka).trim() : null,
        location: location.trim(),
        job_type,
        category: category || 'General',
        salary_range: salary_range?.trim() || null,
        description: description.trim(),
        requirements: requirements ? requirements.trim() : ''
      }
    });
    res.status(201).json({ job });
  })
);

// POST /api/v1/jobs/:id/apply
router.post(
  '/:id/apply',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    const resumeStoragePath = req.body.resume_storage_path || req.body.resumeStoragePath;
    const resumeFilename = req.body.resume_filename || req.body.resumeFilename;
    const coverLetter = req.body.cover_letter ?? req.body.coverLetter ?? '';

    if (!resumeStoragePath || !resumeFilename) {
      return res.status(400).json({ error: 'Resume file upload is required.' });
    }

    const application = await store.applyToJob({
      jobId: req.params.id,
      applicantId: req.user.id,
      applicantName: req.profile?.full_name,
      resumeStoragePath,
      resumeFilename,
      coverLetter: String(coverLetter).trim()
    });

    res.status(201).json({ application });
  })
);

// DELETE /api/v1/jobs/:id
router.delete(
  '/:id',
  writeRateLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore(req);
    await store.deleteJob({
      jobId: req.params.id,
      userId: req.user.id,
      isAdmin: req.profile?.role === 'admin'
    });
    res.json({ success: true });
  })
);

export default router;
