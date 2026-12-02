import { MEDIA_ASSETS } from './mediaAssets';

export const TALUKAS = [
  'Dharashiv',
  'Tuljapur',
  'Omerga',
  'Kalamb',
  'Paranda',
  'Bhum',
  'Lohara',
  'Washi'
];

export const PROFILE_TYPES = [
  {
    value: 'student',
    label: 'Student',
    shortLabel: 'Student',
    description: 'School, college, or competitive exam aspirant building skills & seeking mentorship.',
    symbol: MEDIA_ASSETS.symbols.student,
    badgeColor: '#A83208',
    badgeBg: '#FFF0E2'
  },
  {
    value: 'professional',
    label: 'Professional',
    shortLabel: 'Professional',
    description: 'Working salaried specialist, doctor, engineer, teacher, or consultant.',
    symbol: MEDIA_ASSETS.symbols.professional,
    badgeColor: '#1D4ED8',
    badgeBg: '#EFF6FF'
  },
  {
    value: 'business_owner',
    label: 'Business Owner',
    shortLabel: 'Business Owner',
    description: 'Founder, trader, industrialist, MSME owner, or agribusiness entrepreneur.',
    symbol: MEDIA_ASSETS.symbols.business_owner,
    badgeColor: '#047857',
    badgeBg: '#ECFDF5'
  },
  {
    value: 'general',
    label: 'General Member',
    shortLabel: 'General',
    description: 'Community member, civic volunteer, social contributor, or family representative.',
    symbol: MEDIA_ASSETS.symbols.general,
    badgeColor: '#6D28D9',
    badgeBg: '#F5F3FF'
  }
];

export const PROFILE_TYPE_MAP = Object.fromEntries(PROFILE_TYPES.map((t) => [t.value, t]));

export const DEFAULT_CATEGORIES = [
  'Agriculture & Agri-Tech',
  'Manufacturing & Engineering',
  'Information Technology & Software',
  'Healthcare & Pharmaceuticals',
  'Education & Skill Training',
  'Retail & Wholesale Trade',
  'Renewable Energy & Solar',
  'Construction & Real Estate',
  'Hospitality & Tourism',
  'Professional & Financial Services'
];

export const POST_CATEGORIES = [
  'General',
  'Business Collaboration',
  'Success Story',
  'Regional News',
  'Help & Mentorship',
  'Jobs & Talent',
  'Community Event'
];

export const NETWORKING_INTEREST_OPTIONS = [
  'B2B Partnerships',
  'Mentorship & Guidance',
  'Career & Hiring',
  'Civic & Rural Development',
  'Investment & Funding',
  'Technology & Innovation',
  'Youth Empowerment',
  'Agri-Business Trade'
];

export const JOB_TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract', 'Remote'];

export const APPLICATION_STATUSES = [
  'submitted',
  'reviewed',
  'shortlisted',
  'interviewing',
  'hired',
  'rejected'
];
