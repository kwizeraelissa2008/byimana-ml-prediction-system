import type { StaffRoleId } from '../config/constants';

export type Gender = 'Male' | 'Female';
export type StudentClass = 'S3' | 'S4' | 'S5' | 'S6';
export type ALevelClass = 'S4' | 'S5' | 'S6';
export type Trend = 'Improving' | 'Stable' | 'Declining';
export type SupportLevel = 'High' | 'Medium' | 'Low';
export type ReviewStatus = 'Pending Review' | 'Reviewed' | 'Follow-up Scheduled';

export interface OLevelAcademicRecord {
  mathematics_mark: number;
  physics_mark: number;
  chemistry_mark: number;
  biology_mark: number;
  computer_science_mark: number;
  english_mark: number;
  geography_mark: number;
  history_mark: number;
  mathematics_trend: Trend;
  physics_trend: Trend;
  chemistry_trend: Trend;
  biology_trend: Trend;
  attendance_percentage: number;
  homework_completion_percentage: number;
  weekly_study_hours: number;
  practical_performance: number;
  mock_exam_average: number;
  preferred_subjects: string[];
  career_interest: string;
  learning_resource_access: SupportLevel;
  teacher_support_level: SupportLevel;
  student_preferred_combination: string;
}

export interface ALevelAcademicRecord {
  current_combination: string;
  mathematics_average: number;
  physics_average: number;
  chemistry_average: number;
  biology_average: number;
  computer_science_average: number;
  english_average: number;
  continuous_assessment_average: number;
  mock_exam_average: number;
  practical_average: number;
  attendance_percentage: number;
  homework_completion_percentage: number;
  weekly_study_hours: number;
  past_paper_practice_hours: number;
  learning_resource_access: SupportLevel;
  teacher_support_level: SupportLevel;
  performance_trend: Trend;
}

export interface Student {
  id: string; // e.g., ESB-2026-001
  fullName: string;
  gender: Gender;
  currentClass: StudentClass;
  currentCombination?: string; // for S4-S6
  dateOfBirth?: string;
  guardianContactNote?: string;
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
  oLevelRecord?: OLevelAcademicRecord;
  aLevelRecord?: ALevelAcademicRecord;
}

// Live FastAPI Backend Contracts (inspected from /openapi.json and live probes)
export interface ApiRootResponse {
  system: string;
  status: string;
}

export interface ApiHealthResponse {
  status: string;
  model_a_loaded: boolean;
  model_b_loaded: boolean;
}

export interface ModelAFeatures {
  gender: Gender;
  mathematics_mark: number;
  physics_mark: number;
  chemistry_mark: number;
  biology_mark: number;
  computer_science_mark: number;
  english_mark: number;
  geography_mark: number;
  history_mark: number;
  mathematics_trend: Trend;
  physics_trend: Trend;
  chemistry_trend: Trend;
  biology_trend: Trend;
  attendance_percentage: number;
  homework_completion_percentage: number;
  weekly_study_hours: number;
  practical_performance: number;
  mock_exam_average: number;
  preferred_subjects: string;
  career_interest: string;
  learning_resource_access: SupportLevel;
  teacher_support_level: SupportLevel;
  student_preferred_combination: string;
}

export interface ModelARecommendation {
  combination: string;
  probability: number;
  probability_percentage: number;
}

export interface ModelAResponse {
  model: string;
  top_recommendation: string;
  recommendations: ModelARecommendation[];
  notice: string;
}

export interface ModelBFeatures {
  gender: Gender;
  current_class: ALevelClass;
  current_combination: string;
  mathematics_average: number;
  physics_average: number;
  chemistry_average: number;
  biology_average: number;
  computer_science_average: number;
  english_average: number;
  continuous_assessment_average: number;
  mock_exam_average: number;
  practical_average: number;
  attendance_percentage: number;
  homework_completion_percentage: number;
  weekly_study_hours: number;
  past_paper_practice_hours: number;
  learning_resource_access: SupportLevel;
  teacher_support_level: SupportLevel;
  performance_trend: Trend;
}

export interface ModelBResponse {
  model: string;
  success_probability: number;
  success_percentage: number;
  risk_probability: number;
  risk_percentage: number;
  predicted_outcome: string;
  risk_flag: boolean;
  risk_threshold: number;
  notice: string;
}

export interface PredictionRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentClass: StudentClass;
  modelType: 'Model A' | 'Model B';
  createdAt: string;
  performedBy: string;
  performedByRole: StaffRoleId;
  reviewStatus: ReviewStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  outcomeSummary: string;
  mainProbabilityPct: number;
  riskFlag?: boolean;
  isLiveApiResult: true;
  requestPayload: ModelAFeatures | ModelBFeatures;
  responsePayload: ModelAResponse | ModelBResponse;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  roleId: StaffRoleId;
  roleLabel: string;
  department: string;
  active: boolean;
  lastActiveAt: string;
  isDemoSession?: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: StaffRoleId;
  action: string;
  target: string;
  details: string;
  severity: 'info' | 'review' | 'system';
}

export interface SchoolSettings {
  name: string;
  shortName: string;
  location: string;
  motto: string;
  academicYear: string;
  term: string;
  contactEmail: string;
  requireHumanReviewBanner: boolean;
  enableColdStartNotice: boolean;
}

export type BackendConnectionState = 'connecting' | 'connected' | 'unavailable';

export interface BackendStatusSnapshot {
  state: BackendConnectionState;
  isSlowWakeup: boolean;
  health: ApiHealthResponse | null;
  rootInfo: ApiRootResponse | null;
  latencyMs: number | null;
  lastCheckedAt: string | null;
  errorMessage: string | null;
}
