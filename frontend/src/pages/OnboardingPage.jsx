import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Lock, Phone, Sparkles } from 'lucide-react';
import { api } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  DEFAULT_CATEGORIES,
  NETWORKING_INTEREST_OPTIONS,
  PROFILE_TYPES,
  TALUKAS
} from '../config/constants';
import { MEDIA_ASSETS } from '../config/mediaAssets';

export default function OnboardingPage() {
  const { profile, user, setProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    username: '',
    phone_number: '',
    native_village: '',
    taluka: '',
    district: 'Dharashiv',
    current_city: '',
    profile_type: 'student',
    profession: '',
    company_name: '',
    business_category: '',
    business_type: '',
    services_offered: '',
    business_description: '',
    website_url: '',
    linkedin_url: '',
    networking_interests: [],
    // Type-specific structured details
    details: {
      institution: '',
      course: '',
      graduation_year: '',
      skills_learning: '',
      experience_years: '',
      skills: '',
      business_stage: '',
      team_size: '',
      community_interests: '',
      bio: ''
    }
  });

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => {
        if (res.categories?.length) setCategories(res.categories.map((c) => c.name));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!profile && !user) return;
    const d = profile?.profile_details || {};
    setForm((prev) => ({
      ...prev,
      full_name: profile?.full_name || user?.user_metadata?.full_name || '',
      username: profile?.username || '',
      phone_number: profile?.phone_number || '',
      native_village: profile?.native_village || '',
      taluka: profile?.taluka || '',
      district: profile?.district || 'Dharashiv',
      current_city: profile?.current_city || '',
      profile_type: ['student', 'professional', 'business_owner', 'general'].includes(profile?.profile_type)
        ? profile.profile_type
        : 'student',
      profession: profile?.profession || '',
      company_name: profile?.company_name || '',
      business_category: profile?.business_category || '',
      business_type: profile?.business_type || '',
      services_offered: profile?.services_offered || '',
      business_description: profile?.business_description || '',
      website_url: profile?.website_url || '',
      linkedin_url: profile?.linkedin_url || '',
      networking_interests: Array.isArray(profile?.networking_interests) ? profile.networking_interests : [],
      details: {
        institution: d.institution || '',
        course: d.course || '',
        graduation_year: d.graduation_year || '',
        skills_learning: d.skills_learning || '',
        experience_years: d.experience_years || '',
        skills: d.skills || '',
        business_stage: d.business_stage || '',
        team_size: d.team_size || '',
        community_interests: d.community_interests || '',
        bio: d.bio || ''
      }
    }));
  }, [profile, user]);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const setDetail = (key, value) =>
    setForm((prev) => ({ ...prev, details: { ...prev.details, [key]: value } }));

  const toggleInterest = (tag) => {
    setForm((prev) => {
      const exists = prev.networking_interests.includes(tag);
      return {
        ...prev,
        networking_interests: exists
          ? prev.networking_interests.filter((t) => t !== tag)
          : [...prev.networking_interests, tag]
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const digits = form.phone_number.replace(/\D/g, '');
    if (!form.full_name.trim() || digits.length < 10 || !form.taluka || !form.native_village.trim() || !form.current_city.trim()) {
      showToast('Please fill in your name, a valid 10+ digit phone number, village, taluka, and current city.', 'error');
      return;
    }

    let profileDetails = {};
    let derivedProfession = form.profession.trim();

    if (form.profile_type === 'student') {
      if (!form.details.institution.trim() || !form.details.course.trim()) {
        showToast('Please enter your school/college name and course/stream.', 'error');
        return;
      }
      profileDetails = {
        institution: form.details.institution.trim(),
        course: form.details.course.trim(),
        graduation_year: form.details.graduation_year.trim(),
        skills_learning: form.details.skills_learning.trim()
      };
      derivedProfession = derivedProfession || `Student • ${form.details.course.trim()}`;
    } else if (form.profile_type === 'professional') {
      if (!form.profession.trim()) {
        showToast('Please enter your job title / profession.', 'error');
        return;
      }
      profileDetails = {
        experience_years: form.details.experience_years.trim(),
        skills: form.details.skills.trim()
      };
    } else if (form.profile_type === 'business_owner') {
      if (!form.company_name.trim() || !form.business_category) {
        showToast('Please enter your business name and category.', 'error');
        return;
      }
      profileDetails = {
        business_stage: form.details.business_stage.trim(),
        team_size: form.details.team_size.trim()
      };
      derivedProfession = derivedProfession || 'Business Owner';
    } else {
      profileDetails = {
        community_interests: form.details.community_interests.trim(),
        bio: form.details.bio.trim()
      };
      derivedProfession = derivedProfession || 'Community Member';
    }

    setSaving(true);
    try {
      const res = await api.put('/profiles/me', {
        full_name: form.full_name.trim(),
        username: form.username.trim() || undefined,
        phone_number: form.phone_number.trim(),
        native_village: form.native_village.trim(),
        taluka: form.taluka,
        district: form.district.trim() || 'Dharashiv',
        current_city: form.current_city.trim(),
        profile_type: form.profile_type,
        profession: derivedProfession || null,
        company_name: form.company_name.trim() || null,
        business_category: form.business_category || null,
        business_type: form.business_type || null,
        services_offered: form.services_offered.trim() || null,
        business_description: form.business_description.trim() || null,
        website_url: form.website_url.trim() || null,
        linkedin_url: form.linkedin_url.trim() || null,
        networking_interests: form.networking_interests,
        profile_details: profileDetails,
        is_profile_completed: true
      });
      setProfile(res.profile);
      showToast('Profile saved! Welcome to Dharashiv Foundation.', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      showToast(err.message || 'Unable to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-warm-bg)', padding: '32px 16px' }}>
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <img
            src={MEDIA_ASSETS.logos.full}
            alt="Dharashiv Foundation"
            style={{ height: 40, margin: '0 auto 12px' }}
          />
          <h1 style={{ margin: '0 0 6px', fontSize: 26, fontWeight: 800 }}>Complete Your Member Profile</h1>
          <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: 14.5 }}>
            Choose your profile category and share your regional roots so community members can connect with you.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card">
          <div className="card-body" style={{ padding: 28 }}>
            {/* Step 1: Strictly 4 Profile Types */}
            <h2 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 700 }}>
              1. Select Your Profile Category <span className="required-star">*</span>
            </h2>
            <div className="grid-2" style={{ marginBottom: 24 }}>
              {PROFILE_TYPES.map((pt) => {
                const selected = form.profile_type === pt.value;
                return (
                  <button
                    key={pt.value}
                    type="button"
                    onClick={() => setField('profile_type', pt.value)}
                    style={{
                      textAlign: 'left',
                      padding: 16,
                      borderRadius: 14,
                      border: `2px solid ${selected ? 'var(--color-primary-orange)' : 'var(--color-border)'}`,
                      background: selected ? 'var(--color-light-orange)' : 'var(--color-surface)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 14,
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <img src={pt.symbol} alt={pt.label} style={{ width: 44, height: 44, flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 15.5, color: 'var(--color-text-primary)' }}>
                          {pt.label}
                        </span>
                        {selected && (
                          <span
                            style={{
                              background: 'var(--color-primary-orange)',
                              color: '#fff',
                              width: 22,
                              height: 22,
                              borderRadius: 99,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                          >
                            <Check size={14} />
                          </span>
                        )}
                      </div>
                      <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                        {pt.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Step 2: Basic & Contact Information */}
            <h2 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 700 }}>
              2. Personal &amp; Regional Details
            </h2>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 14px',
                borderRadius: 10,
                background: 'var(--color-light-orange)',
                color: 'var(--color-primary-brown)',
                fontSize: 13,
                marginBottom: 16
              }}
            >
              <Lock size={16} style={{ flexShrink: 0 }} />
              <span>
                Your phone number and email address remain hidden from other members until you accept each other&apos;s connection request.
              </span>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">
                  Full Name <span className="required-star">*</span>
                </label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={form.full_name}
                  onChange={(e) => setField('full_name', e.target.value)}
                  placeholder="Enter your full name"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Phone Number <span className="required-star">*</span>
                </label>
                <div style={{ position: 'relative' }}>
                  <Phone
                    size={16}
                    style={{
                      position: 'absolute',
                      left: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--color-text-muted)'
                    }}
                  />
                  <input
                    type="tel"
                    className="form-control"
                    style={{ paddingLeft: 36 }}
                    required
                    value={form.phone_number}
                    onChange={(e) => setField('phone_number', e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Unique Username (optional — auto-generated if blank)
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={form.username}
                  onChange={(e) => setField('username', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder="e.g., swapnil_naik"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Taluka / Region <span className="required-star">*</span>
                </label>
                <input
                  type="text"
                  list="taluka-suggestions"
                  className="form-control"
                  required
                  value={form.taluka}
                  onChange={(e) => setField('taluka', e.target.value)}
                  placeholder="Enter any taluka or region name"
                />
                <datalist id="taluka-suggestions">
                  {TALUKAS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Native Village / Town <span className="required-star">*</span>
                </label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={form.native_village}
                  onChange={(e) => setField('native_village', e.target.value)}
                  placeholder="e.g., Ter, Naldurg, Murum"
                />
              </div>

              <div className="form-group">
                <label className="form-label">
                  Current Residence City <span className="required-star">*</span>
                </label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={form.current_city}
                  onChange={(e) => setField('current_city', e.target.value)}
                  placeholder="e.g., Dharashiv, Pune, Mumbai"
                />
              </div>

              <div className="form-group">
                <label className="form-label">District</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.district}
                  onChange={(e) => setField('district', e.target.value)}
                />
              </div>
            </div>

            {/* Step 3: Relevant Profile-Specific Details */}
            <h2 style={{ margin: '10px 0 12px', fontSize: 17, fontWeight: 700 }}>
              3. Relevant Details for {PROFILE_TYPES.find((p) => p.value === form.profile_type)?.label}
            </h2>

            {form.profile_type === 'student' && (
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">
                    College / University / School <span className="required-star">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={form.details.institution}
                    onChange={(e) => setDetail('institution', e.target.value)}
                    placeholder="e.g., Government College of Engineering"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Course / Degree / Stream <span className="required-star">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={form.details.course}
                    onChange={(e) => setDetail('course', e.target.value)}
                    placeholder="e.g., B.Tech Computer Engineering, MPSC Prep"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Expected Graduation Year</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.details.graduation_year}
                    onChange={(e) => setDetail('graduation_year', e.target.value)}
                    placeholder="e.g., 2027"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Key Skills / Career Goal</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.details.skills_learning}
                    onChange={(e) => setDetail('skills_learning', e.target.value)}
                    placeholder="e.g., Web Development, Agri-Tech, Civil Services"
                  />
                </div>
              </div>
            )}

            {form.profile_type === 'professional' && (
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">
                    Job Title / Profession <span className="required-star">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={form.profession}
                    onChange={(e) => setField('profession', e.target.value)}
                    placeholder="e.g., Software Engineer, Doctor, Chartered Accountant"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Organization / Company</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.company_name}
                    onChange={(e) => setField('company_name', e.target.value)}
                    placeholder="Current employer or practice"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Industry Sector</label>
                  <select
                    className="form-control"
                    value={form.business_category}
                    onChange={(e) => setField('business_category', e.target.value)}
                  >
                    <option value="">Select Industry Sector</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Years of Experience</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.details.experience_years}
                    onChange={(e) => setDetail('experience_years', e.target.value)}
                    placeholder="e.g., 5+ years"
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Core Expertise / Skills</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.details.skills}
                    onChange={(e) => setDetail('skills', e.target.value)}
                    placeholder="e.g., Cloud Architecture, Tax Advisory, Medical Diagnostics"
                  />
                </div>
              </div>
            )}

            {form.profile_type === 'business_owner' && (
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">
                    Business / Enterprise Name <span className="required-star">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={form.company_name}
                    onChange={(e) => setField('company_name', e.target.value)}
                    placeholder="e.g., Balaghat Agro Industries"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Business Category <span className="required-star">*</span>
                  </label>
                  <select
                    className="form-control"
                    required
                    value={form.business_category}
                    onChange={(e) => setField('business_category', e.target.value)}
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Business Model</label>
                  <select
                    className="form-control"
                    value={form.business_type}
                    onChange={(e) => setField('business_type', e.target.value)}
                  >
                    <option value="">Select Business Type</option>
                    <option value="B2B">B2B</option>
                    <option value="B2C">B2C</option>
                    <option value="B2B & B2C">B2B &amp; B2C</option>
                    <option value="Manufacturing">Manufacturing</option>
                    <option value="Retail / Wholesale">Retail / Wholesale</option>
                    <option value="Agribusiness">Agribusiness</option>
                    <option value="Services">Services</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Business Stage / Team Size</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.details.business_stage}
                    onChange={(e) => setDetail('business_stage', e.target.value)}
                    placeholder="e.g., Established MSME • 15 employees"
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Products / Services Offered</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.services_offered}
                    onChange={(e) => setField('services_offered', e.target.value)}
                    placeholder="Key products, services, or trade offerings"
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">About Your Business</label>
                  <textarea
                    className="form-control"
                    value={form.business_description}
                    onChange={(e) => setField('business_description', e.target.value)}
                    placeholder="Briefly describe your business journey and how you collaborate..."
                  />
                </div>
              </div>
            )}

            {form.profile_type === 'general' && (
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Role / Community Focus</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.profession}
                    onChange={(e) => setField('profession', e.target.value)}
                    placeholder="e.g., Social Worker, Educator, Farmer, Resident"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Areas You Want to Support</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.details.community_interests}
                    onChange={(e) => setDetail('community_interests', e.target.value)}
                    placeholder="e.g., Rural Education, Cultural Heritage, Blood Donation"
                  />
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label className="form-label">Short Introduction</label>
                  <textarea
                    className="form-control"
                    value={form.details.bio}
                    onChange={(e) => setDetail('bio', e.target.value)}
                    placeholder="Share a brief introduction with fellow community members..."
                  />
                </div>
              </div>
            )}

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">LinkedIn Profile URL</label>
                <input
                  type="url"
                  className="form-control"
                  value={form.linkedin_url}
                  onChange={(e) => setField('linkedin_url', e.target.value)}
                  placeholder="https://linkedin.com/in/your-profile"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Website / Portfolio URL</label>
                <input
                  type="url"
                  className="form-control"
                  value={form.website_url}
                  onChange={(e) => setField('website_url', e.target.value)}
                  placeholder="https://yourwebsite.com"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Networking Interests</label>
              <div className="chip-grid">
                {NETWORKING_INTEREST_OPTIONS.map((tag) => {
                  const active = form.networking_interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`chip-btn ${active ? 'active' : ''}`}
                      onClick={() => toggleInterest(tag)}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 22 }}>
              <button type="submit" disabled={saving} className="btn btn-primary btn-lg">
                <Sparkles size={18} />
                <span>{saving ? 'Saving Profile...' : 'Complete Profile & Enter Portal'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
