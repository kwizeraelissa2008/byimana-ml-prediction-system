const viteApiBase =
  typeof import.meta !== 'undefined' &&
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL;

export const API_BASE_URL = (
  viteApiBase || 'https://byimana-ml-backend-1.onrender.com'
).replace(/\/+$/, '');

export const SCHOOL_DEFAULTS = {
  name: 'École des Sciences Byimana',
  shortName: 'ESB',
  location: 'Ruhango District, Southern Province, Rwanda',
  motto: 'Scientia et Sapientia',
  academicYear: '2026–2027',
  term: 'Term 1',
  contactEmail: 'dos@esbyimana.rw',
  riskThresholdNotice:
    'The experimental risk threshold (0.295) comes from the synthetic training build and is not an officially approved ESB policy threshold.',
};

export interface CombinationMeta {
  code: string;
  name: string;
  subjects: string[];
  pathway: string;
  color: string;
}

export const A_LEVEL_COMBINATIONS: CombinationMeta[] = [
  {
    code: 'PCM',
    name: 'Physics, Chemistry & Mathematics',
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    pathway: 'Engineering, Physical Sciences & Applied Computing',
    color: '#064E3B',
  },
  {
    code: 'PCB',
    name: 'Physics, Chemistry & Biology',
    subjects: ['Physics', 'Chemistry', 'Biology'],
    pathway: 'Medicine, Pharmacy, Dentistry & Biomedical Sciences',
    color: '#0A6B52',
  },
  {
    code: 'MCB',
    name: 'Mathematics, Chemistry & Biology',
    subjects: ['Mathematics', 'Chemistry', 'Biology'],
    pathway: 'Biotechnology, Medicine, Agriculture & Life Sciences',
    color: '#15803D',
  },
  {
    code: 'MPC',
    name: 'Mathematics, Physics & Computer Science',
    subjects: ['Mathematics', 'Physics', 'Computer Science'],
    pathway: 'Software Engineering, AI, Robotics & Data Science',
    color: '#D4AF37',
  },
  {
    code: 'MEG',
    name: 'Mathematics, Economics & Geography',
    subjects: ['Mathematics', 'Economics', 'Geography'],
    pathway: 'Economics, Finance, Statistics & Urban Planning',
    color: '#0F766E',
  },
  {
    code: 'BCG',
    name: 'Biology, Chemistry & Geography',
    subjects: ['Biology', 'Chemistry', 'Geography'],
    pathway: 'Environmental Science, Public Health & Geosciences',
    color: '#64748B',
  },
];

export const COMBINATION_CODES = A_LEVEL_COMBINATIONS.map((c) => c.code);

export const SUBJECT_INTEREST_OPTIONS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'English',
  'Geography',
  'History',
  'Economics',
] as const;

export const CAREER_INTEREST_OPTIONS = [
  'Medicine',
  'Engineering',
  'Software & Computing',
  'Finance & Economics',
  'Environmental Science',
  'Biotechnology & Research',
  'Architecture & Planning',
  'Education & Academia',
  'Undecided',
] as const;

export const TREND_OPTIONS = ['Improving', 'Stable', 'Declining'] as const;
export const LEVEL_OPTIONS = ['High', 'Medium', 'Low'] as const;
export const GENDER_OPTIONS = ['Male', 'Female'] as const;
export const ALL_CLASS_OPTIONS = ['S3', 'S4', 'S5', 'S6'] as const;
export const A_LEVEL_CLASS_OPTIONS = ['S4', 'S5', 'S6'] as const;

export const ROLE_DEFINITIONS = [
  {
    id: 'platform_admin',
    name: 'Platform Administrator',
    scope: 'Full system configuration, API monitoring, audit access, and RBAC governance',
    permissions: ['View Dashboard', 'Manage Students', 'Run Model A', 'Run Model B', 'View History', 'Review Predictions', 'Export Reports', 'Manage Users', 'System Settings', 'View Audit Logs'],
  },
  {
    id: 'school_admin',
    name: 'School Administrator',
    scope: 'Institutional records, staff provisioning, reporting, and policy oversight',
    permissions: ['View Dashboard', 'Manage Students', 'Run Model A', 'Run Model B', 'View History', 'Review Predictions', 'Export Reports', 'Manage Users', 'View Audit Logs'],
  },
  {
    id: 'principal',
    name: 'Principal',
    scope: 'Executive school oversight, human review sign-off, and analytics',
    permissions: ['View Dashboard', 'View Students', 'View History', 'Review Predictions', 'Export Reports', 'View Audit Logs'],
  },
  {
    id: 'director_of_studies',
    name: 'Director of Studies',
    scope: 'Academic planning, combination guidance review, and exam readiness interventions',
    permissions: ['View Dashboard', 'Manage Students', 'Run Model A', 'Run Model B', 'View History', 'Review Predictions', 'Export Reports'],
  },
  {
    id: 'dean_of_discipline',
    name: 'Dean of Discipline',
    scope: 'Attendance context and pastoral follow-up (no punitive prediction use allowed)',
    permissions: ['View Dashboard', 'View Students', 'View History', 'Export Reports'],
  },
  {
    id: 'class_teacher',
    name: 'Class Teacher',
    scope: 'Assigned class roster, support monitoring, and academic referrals',
    permissions: ['View Dashboard', 'Manage Students', 'Run Model A', 'Run Model B', 'View History', 'Export Reports'],
  },
  {
    id: 'subject_teacher',
    name: 'Subject Teacher',
    scope: 'Subject mark input context and targeted tutoring recommendations',
    permissions: ['View Dashboard', 'View Students', 'View History'],
  },
] as const;

export type StaffRoleId = (typeof ROLE_DEFINITIONS)[number]['id'];

export const MODEL_A_REQUIRED_FEATURES = [
  'gender',
  'mathematics_mark',
  'physics_mark',
  'chemistry_mark',
  'biology_mark',
  'computer_science_mark',
  'english_mark',
  'geography_mark',
  'history_mark',
  'mathematics_trend',
  'physics_trend',
  'chemistry_trend',
  'biology_trend',
  'attendance_percentage',
  'homework_completion_percentage',
  'weekly_study_hours',
  'practical_performance',
  'mock_exam_average',
  'preferred_subjects',
  'career_interest',
  'learning_resource_access',
  'teacher_support_level',
  'student_preferred_combination',
] as const;

export const MODEL_B_REQUIRED_FEATURES = [
  'gender',
  'current_class',
  'current_combination',
  'mathematics_average',
  'physics_average',
  'chemistry_average',
  'biology_average',
  'computer_science_average',
  'english_average',
  'continuous_assessment_average',
  'mock_exam_average',
  'practical_average',
  'attendance_percentage',
  'homework_completion_percentage',
  'weekly_study_hours',
  'past_paper_practice_hours',
  'learning_resource_access',
  'teacher_support_level',
  'performance_trend',
] as const;
