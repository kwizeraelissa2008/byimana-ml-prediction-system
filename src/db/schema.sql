-- =====================================================================
-- BYIMANA STUDENT SUCCESS & PATHWAY PREDICTION SYSTEM
-- Production PostgreSQL Schema Blueprint (École des Sciences Byimana)
-- =====================================================================
-- This file documents the relational PostgreSQL schema designed to
-- replace the development-mode in-memory repository when connected to
-- a secured backend database. Sensitive student data must NOT be stored
-- in browser localStorage.

CREATE TABLE roles (
    id VARCHAR(40) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    scope_description TEXT NOT NULL,
    permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(160) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role_id VARCHAR(40) NOT NULL REFERENCES roles(id),
    department VARCHAR(120) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_active_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE students (
    id VARCHAR(40) PRIMARY KEY, -- e.g. ESB-2026-001
    full_name VARCHAR(160) NOT NULL,
    gender VARCHAR(16) NOT NULL CHECK (gender IN ('Male', 'Female')),
    current_class VARCHAR(8) NOT NULL CHECK (current_class IN ('S3', 'S4', 'S5', 'S6')),
    current_combination VARCHAR(10),
    date_of_birth DATE,
    is_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE academic_records_olevel (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id VARCHAR(40) NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year VARCHAR(16) NOT NULL,
    mathematics_mark NUMERIC(5,2) NOT NULL CHECK (mathematics_mark BETWEEN 0 AND 100),
    physics_mark NUMERIC(5,2) NOT NULL CHECK (physics_mark BETWEEN 0 AND 100),
    chemistry_mark NUMERIC(5,2) NOT NULL CHECK (chemistry_mark BETWEEN 0 AND 100),
    biology_mark NUMERIC(5,2) NOT NULL CHECK (biology_mark BETWEEN 0 AND 100),
    computer_science_mark NUMERIC(5,2) NOT NULL CHECK (computer_science_mark BETWEEN 0 AND 100),
    english_mark NUMERIC(5,2) NOT NULL CHECK (english_mark BETWEEN 0 AND 100),
    geography_mark NUMERIC(5,2) NOT NULL CHECK (geography_mark BETWEEN 0 AND 100),
    history_mark NUMERIC(5,2) NOT NULL CHECK (history_mark BETWEEN 0 AND 100),
    mathematics_trend VARCHAR(16) NOT NULL CHECK (mathematics_trend IN ('Improving', 'Stable', 'Declining')),
    physics_trend VARCHAR(16) NOT NULL CHECK (physics_trend IN ('Improving', 'Stable', 'Declining')),
    chemistry_trend VARCHAR(16) NOT NULL CHECK (chemistry_trend IN ('Improving', 'Stable', 'Declining')),
    biology_trend VARCHAR(16) NOT NULL CHECK (biology_trend IN ('Improving', 'Stable', 'Declining')),
    attendance_percentage NUMERIC(5,2) NOT NULL CHECK (attendance_percentage BETWEEN 0 AND 100),
    homework_completion_percentage NUMERIC(5,2) NOT NULL CHECK (homework_completion_percentage BETWEEN 0 AND 100),
    weekly_study_hours NUMERIC(5,2) NOT NULL CHECK (weekly_study_hours >= 0),
    practical_performance NUMERIC(5,2) NOT NULL CHECK (practical_performance BETWEEN 0 AND 100),
    mock_exam_average NUMERIC(5,2) NOT NULL CHECK (mock_exam_average BETWEEN 0 AND 100),
    preferred_subjects TEXT[] NOT NULL DEFAULT '{}',
    career_interest VARCHAR(100) NOT NULL,
    learning_resource_access VARCHAR(16) NOT NULL CHECK (learning_resource_access IN ('High', 'Medium', 'Low')),
    teacher_support_level VARCHAR(16) NOT NULL CHECK (teacher_support_level IN ('High', 'Medium', 'Low')),
    student_preferred_combination VARCHAR(10) NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE academic_records_alevel (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id VARCHAR(40) NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    academic_year VARCHAR(16) NOT NULL,
    current_combination VARCHAR(10) NOT NULL,
    mathematics_average NUMERIC(5,2) NOT NULL CHECK (mathematics_average BETWEEN 0 AND 100),
    physics_average NUMERIC(5,2) NOT NULL CHECK (physics_average BETWEEN 0 AND 100),
    chemistry_average NUMERIC(5,2) NOT NULL CHECK (chemistry_average BETWEEN 0 AND 100),
    biology_average NUMERIC(5,2) NOT NULL CHECK (biology_average BETWEEN 0 AND 100),
    computer_science_average NUMERIC(5,2) NOT NULL CHECK (computer_science_average BETWEEN 0 AND 100),
    english_average NUMERIC(5,2) NOT NULL CHECK (english_average BETWEEN 0 AND 100),
    continuous_assessment_average NUMERIC(5,2) NOT NULL CHECK (continuous_assessment_average BETWEEN 0 AND 100),
    mock_exam_average NUMERIC(5,2) NOT NULL CHECK (mock_exam_average BETWEEN 0 AND 100),
    practical_average NUMERIC(5,2) NOT NULL CHECK (practical_average BETWEEN 0 AND 100),
    attendance_percentage NUMERIC(5,2) NOT NULL CHECK (attendance_percentage BETWEEN 0 AND 100),
    homework_completion_percentage NUMERIC(5,2) NOT NULL CHECK (homework_completion_percentage BETWEEN 0 AND 100),
    weekly_study_hours NUMERIC(5,2) NOT NULL CHECK (weekly_study_hours >= 0),
    past_paper_practice_hours NUMERIC(5,2) NOT NULL CHECK (past_paper_practice_hours >= 0),
    learning_resource_access VARCHAR(16) NOT NULL CHECK (learning_resource_access IN ('High', 'Medium', 'Low')),
    teacher_support_level VARCHAR(16) NOT NULL CHECK (teacher_support_level IN ('High', 'Medium', 'Low')),
    performance_trend VARCHAR(16) NOT NULL CHECK (performance_trend IN ('Improving', 'Stable', 'Declining')),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id VARCHAR(40) NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
    model_type VARCHAR(16) NOT NULL CHECK (model_type IN ('Model A', 'Model B')),
    performed_by_user_id UUID REFERENCES users(id),
    performed_by_role VARCHAR(40) NOT NULL REFERENCES roles(id),
    request_payload JSONB NOT NULL,
    response_payload JSONB NOT NULL,
    outcome_summary VARCHAR(160) NOT NULL,
    main_probability_pct NUMERIC(5,2) NOT NULL,
    risk_flag BOOLEAN,
    review_status VARCHAR(32) NOT NULL DEFAULT 'Pending Review'
        CHECK (review_status IN ('Pending Review', 'Reviewed', 'Follow-up Scheduled')),
    review_note TEXT,
    reviewed_by_user_id UUID REFERENCES users(id),
    reviewed_at TIMESTAMPTZ,
    model_data_disclaimer TEXT NOT NULL DEFAULT 'Experimental synthetic-data prediction. Human review required.',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id),
    actor_role VARCHAR(40) NOT NULL,
    action VARCHAR(120) NOT NULL,
    target VARCHAR(160) NOT NULL,
    details TEXT,
    severity VARCHAR(16) NOT NULL CHECK (severity IN ('info', 'review', 'system')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_predictions_student_id ON predictions(student_id);
CREATE INDEX idx_predictions_created_at ON predictions(created_at DESC);
CREATE INDEX idx_predictions_review_status ON predictions(review_status);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at DESC);
