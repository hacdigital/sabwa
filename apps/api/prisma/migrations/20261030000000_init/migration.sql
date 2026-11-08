-- EduAttend: skema awal (multi-tenant, satu database PostgreSQL).
-- Semua tabel operasional sekolah memiliki tenant_id. RLS diaktifkan di migrasi berikutnya.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------- ENUM
CREATE TYPE user_role AS ENUM ('PLATFORM_ADMIN', 'ADMIN', 'KEPSEK', 'GURU', 'SISWA');
CREATE TYPE gender AS ENUM ('L', 'P');
CREATE TYPE student_status AS ENUM ('AKTIF', 'LULUS', 'PINDAH', 'NONAKTIF');
CREATE TYPE attendance_status AS ENUM ('HADIR', 'SAKIT', 'IZIN', 'ALPA', 'TERLAMBAT', 'DINAS');
CREATE TYPE notification_type AS ENUM ('DAILY_ABSENCE', 'LESSON_ABSENCE', 'DIGEST_ABSENCE');
CREATE TYPE notification_status AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'DELIVERED', 'FAILED', 'CANCELLED');
CREATE TYPE subscription_status AS ENUM ('TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED', 'EXPIRED');
CREATE TYPE payment_status AS ENUM ('PENDING', 'PAID', 'FAILED', 'EXPIRED');

-- ---------------------------------------------------------------- PLATFORM
CREATE TABLE subscription_plans (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code             text NOT NULL UNIQUE,
  name             text NOT NULL,
  price_idr        integer NOT NULL DEFAULT 0 CHECK (price_idr >= 0),
  max_students     integer NOT NULL CHECK (max_students > 0),
  max_users        integer NOT NULL CHECK (max_users > 0),
  wa_quota_monthly integer NOT NULL DEFAULT 0 CHECK (wa_quota_monthly >= 0),
  features         jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE tenants (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug       text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name       text NOT NULL,
  npsn       text,
  address    text,
  phone      text,
  timezone   text NOT NULL DEFAULT 'Asia/Jakarta',
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE subscriptions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  plan_id            uuid NOT NULL REFERENCES subscription_plans(id),
  status             subscription_status NOT NULL DEFAULT 'TRIAL',
  trial_ends_at      timestamptz,
  current_period_end timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX subscriptions_one_current_idx ON subscriptions (tenant_id)
  WHERE status IN ('TRIAL', 'ACTIVE', 'PAST_DUE');

CREATE TABLE subscription_events (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  from_plan  text,
  to_plan    text,
  from_status subscription_status,
  to_status  subscription_status,
  actor_id   uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  subscription_id uuid REFERENCES subscriptions(id),
  amount_idr      integer NOT NULL CHECK (amount_idr >= 0),
  status          payment_status NOT NULL DEFAULT 'PENDING',
  provider        text NOT NULL DEFAULT 'manual',
  provider_ref    text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX payments_provider_ref_idx ON payments (provider, provider_ref) WHERE provider_ref IS NOT NULL;

CREATE TABLE platform_settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------- PENGGUNA
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid REFERENCES tenants(id) ON DELETE RESTRICT, -- NULL = pengelola platform
  email         text NOT NULL,
  password_hash text NOT NULL,
  full_name     text NOT NULL,
  role          user_role NOT NULL,
  is_active     boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT false,
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  CHECK ((role = 'PLATFORM_ADMIN') = (tenant_id IS NULL))
);
CREATE UNIQUE INDEX users_email_lower_idx ON users (lower(email));
CREATE INDEX users_tenant_role_idx ON users (tenant_id, role);

CREATE TABLE teacher_profiles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id    uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
  nip        text,
  phone      text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX teacher_profiles_nip_idx ON teacher_profiles (tenant_id, nip) WHERE nip IS NOT NULL;

-- ---------------------------------------------------------------- AKADEMIK
CREATE TABLE academic_years (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  name       text NOT NULL,
  start_date date NOT NULL,
  end_date   date NOT NULL,
  is_active  boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date > start_date),
  UNIQUE (tenant_id, name)
);
CREATE UNIQUE INDEX academic_years_one_active_idx ON academic_years (tenant_id) WHERE is_active;

CREATE TABLE semesters (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  name             text NOT NULL,
  start_date       date NOT NULL,
  end_date         date NOT NULL,
  is_active        boolean NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date > start_date),
  UNIQUE (tenant_id, academic_year_id, name)
);
CREATE UNIQUE INDEX semesters_one_active_idx ON semesters (tenant_id) WHERE is_active;

CREATE TABLE school_classes (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  name             text NOT NULL,
  grade_level      smallint NOT NULL CHECK (grade_level BETWEEN 1 AND 13),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, academic_year_id, name)
);

CREATE TABLE subjects (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  code       text NOT NULL,
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE student_profiles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  user_id    uuid UNIQUE REFERENCES users(id) ON DELETE RESTRICT, -- disiapkan untuk portal siswa (versi mendatang)
  nis        text,
  nisn       text,
  full_name  text NOT NULL,
  gender     gender,
  status     student_status NOT NULL DEFAULT 'AKTIF',
  entry_year smallint,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX student_nis_idx ON student_profiles (tenant_id, nis) WHERE nis IS NOT NULL;
CREATE UNIQUE INDEX student_nisn_idx ON student_profiles (tenant_id, nisn) WHERE nisn IS NOT NULL;
CREATE INDEX student_name_idx ON student_profiles (tenant_id, lower(full_name));

CREATE TABLE parent_contacts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  student_id  uuid NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  name        text NOT NULL,
  relation    text NOT NULL DEFAULT 'Orang tua',
  phone_e164  text NOT NULL CHECK (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  is_primary  boolean NOT NULL DEFAULT false,
  is_verified boolean NOT NULL DEFAULT false,
  wa_consent  boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX parent_contacts_student_idx ON parent_contacts (tenant_id, student_id);
CREATE UNIQUE INDEX parent_contacts_primary_idx ON parent_contacts (student_id) WHERE is_primary;

CREATE TABLE enrollments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  student_id       uuid NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
  class_id         uuid NOT NULL REFERENCES school_classes(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  started_at       date NOT NULL DEFAULT current_date,
  ended_at         date,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX enrollments_one_active_idx ON enrollments (student_id, academic_year_id) WHERE ended_at IS NULL;
CREATE INDEX enrollments_class_idx ON enrollments (tenant_id, class_id) WHERE ended_at IS NULL;

CREATE TABLE academic_calendar (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  date       date NOT NULL,
  name       text NOT NULL,
  is_holiday boolean NOT NULL DEFAULT true,
  UNIQUE (tenant_id, date, name)
);

-- ---------------------------------------------------------------- PENGAJARAN
CREATE TABLE teaching_assignments (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  teacher_id  uuid NOT NULL REFERENCES teacher_profiles(id) ON DELETE RESTRICT,
  class_id    uuid NOT NULL REFERENCES school_classes(id) ON DELETE RESTRICT,
  subject_id  uuid NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  semester_id uuid NOT NULL REFERENCES semesters(id) ON DELETE RESTRICT,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, subject_id, semester_id)
);
CREATE INDEX teaching_assignments_teacher_idx ON teaching_assignments (tenant_id, teacher_id);

-- start_min / end_min = menit sejak 00:00. Bentrok dicegah di level database.
CREATE TABLE teaching_schedules (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  assignment_id uuid NOT NULL REFERENCES teaching_assignments(id) ON DELETE RESTRICT,
  semester_id   uuid NOT NULL REFERENCES semesters(id) ON DELETE RESTRICT,
  teacher_id    uuid NOT NULL REFERENCES teacher_profiles(id) ON DELETE RESTRICT,
  class_id      uuid NOT NULL REFERENCES school_classes(id) ON DELETE RESTRICT,
  subject_id    uuid NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  day_of_week   smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  start_min     smallint NOT NULL CHECK (start_min BETWEEN 0 AND 1439),
  end_min       smallint NOT NULL CHECK (end_min BETWEEN 1 AND 1440),
  room          text,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (end_min > start_min),
  CONSTRAINT schedule_teacher_no_overlap EXCLUDE USING gist (
    tenant_id WITH =, teacher_id WITH =, semester_id WITH =, day_of_week WITH =,
    int4range(start_min, end_min) WITH &&
  ) WHERE (is_active),
  CONSTRAINT schedule_class_no_overlap EXCLUDE USING gist (
    tenant_id WITH =, class_id WITH =, semester_id WITH =, day_of_week WITH =,
    int4range(start_min, end_min) WITH &&
  ) WHERE (is_active)
);
CREATE INDEX schedules_teacher_day_idx ON teaching_schedules (tenant_id, teacher_id, day_of_week);

CREATE TABLE schedule_changes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  schedule_id uuid NOT NULL,
  actor_id    uuid NOT NULL,
  action      text NOT NULL,
  before      jsonb,
  after       jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE homeroom_assignments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  class_id         uuid NOT NULL REFERENCES school_classes(id) ON DELETE RESTRICT,
  teacher_id       uuid NOT NULL REFERENCES teacher_profiles(id) ON DELETE RESTRICT,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
  valid_from       date NOT NULL DEFAULT current_date,
  valid_to         date,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
-- Satu wali kelas aktif per kelas, dan satu guru hanya membina satu kelas aktif per tahun ajaran.
CREATE UNIQUE INDEX homeroom_one_per_class_idx ON homeroom_assignments (class_id, academic_year_id) WHERE valid_to IS NULL;
CREATE UNIQUE INDEX homeroom_one_per_teacher_idx ON homeroom_assignments (teacher_id, academic_year_id) WHERE valid_to IS NULL;

-- ---------------------------------------------------------------- ABSENSI
CREATE TABLE teacher_attendance (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  teacher_id  uuid NOT NULL REFERENCES teacher_profiles(id) ON DELETE RESTRICT,
  date        date NOT NULL,
  status      attendance_status NOT NULL,
  note        text,
  recorded_by uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, date)
);
CREATE INDEX teacher_attendance_date_idx ON teacher_attendance (tenant_id, date);

CREATE TABLE daily_attendance (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  student_id  uuid NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
  class_id    uuid NOT NULL REFERENCES school_classes(id) ON DELETE RESTRICT,
  date        date NOT NULL,
  status      attendance_status NOT NULL,
  note        text,
  recorded_by uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  updated_by  uuid,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, date)
);
CREATE INDEX daily_attendance_class_date_idx ON daily_attendance (tenant_id, class_id, date);

CREATE TABLE lesson_sessions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  schedule_id  uuid NOT NULL REFERENCES teaching_schedules(id) ON DELETE RESTRICT,
  class_id     uuid NOT NULL REFERENCES school_classes(id) ON DELETE RESTRICT,
  subject_id   uuid NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  teacher_id   uuid NOT NULL REFERENCES teacher_profiles(id) ON DELETE RESTRICT,
  date         date NOT NULL,
  recorded_by  uuid NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (schedule_id, date)
);
CREATE INDEX lesson_sessions_class_date_idx ON lesson_sessions (tenant_id, class_id, date);

CREATE TABLE lesson_records (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  session_id uuid NOT NULL REFERENCES lesson_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
  status     attendance_status NOT NULL,
  note       text,
  updated_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, student_id)
);
CREATE INDEX lesson_records_student_idx ON lesson_records (tenant_id, student_id);

-- Riwayat perubahan absensi (harian, mapel, guru) dan nilai
CREATE TABLE attendance_revisions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  kind        text NOT NULL CHECK (kind IN ('DAILY', 'LESSON', 'TEACHER')),
  record_id   uuid NOT NULL,
  from_status attendance_status,
  to_status   attendance_status NOT NULL,
  reason      text,
  actor_id    uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attendance_revisions_record_idx ON attendance_revisions (tenant_id, kind, record_id);

-- ---------------------------------------------------------------- NILAI
-- Satu baris = satu komponen penilaian (mis. Tugas 1, UTS) milik satu penugasan mengajar.
CREATE TABLE grade_categories (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  assignment_id uuid NOT NULL REFERENCES teaching_assignments(id) ON DELETE CASCADE,
  name          text NOT NULL,
  kind          text NOT NULL DEFAULT 'TUGAS',
  weight        numeric(5,2) NOT NULL CHECK (weight > 0 AND weight <= 100),
  max_score     numeric(5,2) NOT NULL DEFAULT 100 CHECK (max_score > 0),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, name)
);

CREATE TABLE grade_records (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL REFERENCES grade_categories(id) ON DELETE CASCADE,
  student_id  uuid NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
  score       numeric(5,2) NOT NULL CHECK (score >= 0),
  note        text,
  updated_by  uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, student_id)
);

CREATE TABLE grade_history (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL,
  student_id  uuid NOT NULL,
  old_score   numeric(5,2),
  new_score   numeric(5,2) NOT NULL,
  actor_id    uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX grade_history_idx ON grade_history (tenant_id, category_id, student_id);

-- ---------------------------------------------------------------- PENGATURAN & NOTIFIKASI
CREATE TABLE school_settings (
  tenant_id               uuid PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  notifications_enabled   boolean NOT NULL DEFAULT false, -- aktif manual setelah onboarding & uji
  daily_notif_enabled     boolean NOT NULL DEFAULT true,
  lesson_notif_enabled    boolean NOT NULL DEFAULT true,
  digest_mode             boolean NOT NULL DEFAULT true,  -- ringkas per hari agar tidak spam
  send_time               text NOT NULL DEFAULT '17:00' CHECK (send_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  require_verified_phone  boolean NOT NULL DEFAULT true,
  max_attempts            smallint NOT NULL DEFAULT 5 CHECK (max_attempts BETWEEN 1 AND 10),
  edit_window_hours       smallint NOT NULL DEFAULT 24 CHECK (edit_window_hours BETWEEN 0 AND 720),
  grade_min               numeric(5,2) NOT NULL DEFAULT 0,
  grade_max               numeric(5,2) NOT NULL DEFAULT 100,
  absence_alert_percent   smallint NOT NULL DEFAULT 10 CHECK (absence_alert_percent BETWEEN 1 AND 100),
  updated_at              timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE notification_templates (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  type       notification_type NOT NULL,
  body       text NOT NULL,
  is_active  boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, type)
);

CREATE TABLE notification_queue (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  type                notification_type NOT NULL,
  student_id          uuid NOT NULL REFERENCES student_profiles(id) ON DELETE RESTRICT,
  parent_contact_id   uuid REFERENCES parent_contacts(id) ON DELETE SET NULL,
  source_id           uuid,            -- daily_attendance.id atau lesson_records.id (NULL untuk digest)
  for_date            date NOT NULL,
  scheduled_at        timestamptz NOT NULL,
  status              notification_status NOT NULL DEFAULT 'PENDING',
  to_phone            text,
  idempotency_key     text NOT NULL UNIQUE,
  attempts            smallint NOT NULL DEFAULT 0,
  last_error          text,
  provider_message_id text,
  followup_needed     boolean NOT NULL DEFAULT false, -- absensi dikoreksi setelah pesan terkirim
  locked_at           timestamptz,
  sent_at             timestamptz,
  delivered_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notification_due_idx ON notification_queue (scheduled_at) WHERE status IN ('PENDING', 'PROCESSING');
CREATE INDEX notification_tenant_idx ON notification_queue (tenant_id, for_date, status);
CREATE INDEX notification_provider_idx ON notification_queue (provider_message_id) WHERE provider_message_id IS NOT NULL;
CREATE INDEX notification_source_idx ON notification_queue (tenant_id, source_id);

CREATE TABLE notification_attempts (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  queue_id   uuid NOT NULL REFERENCES notification_queue(id) ON DELETE CASCADE,
  attempt_no smallint NOT NULL,
  ok         boolean NOT NULL,
  response   jsonb,
  error      text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notification_attempts_queue_idx ON notification_attempts (queue_id);

CREATE TABLE audit_logs (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid REFERENCES tenants(id) ON DELETE RESTRICT,
  actor_id   uuid,
  action     text NOT NULL,
  entity     text NOT NULL,
  entity_id  text,
  data       jsonb,
  ip         text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_tenant_idx ON audit_logs (tenant_id, created_at DESC);
