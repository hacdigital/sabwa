-- Pendaftaran PIC sekolah dari situs publik. Tabel tingkat platform (tanpa tenant_id, tanpa RLS).
-- Hanya diakses lewat role sistem; role aplikasi sengaja TIDAK diberi hak apa pun.
CREATE TABLE school_registrations (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref_code            text NOT NULL UNIQUE,
  status              text NOT NULL DEFAULT 'BARU' CHECK (status IN ('BARU','DIHUBUNGI','DEMO','AKTIF','DITOLAK')),
  -- Data sekolah
  school_name         text NOT NULL,
  npsn                text,
  school_level        text NOT NULL,
  ownership           text NOT NULL,
  accreditation       text,
  address             text NOT NULL,
  province            text NOT NULL,
  city                text NOT NULL,
  district            text,
  postal_code         text,
  school_phone        text,
  school_email        text,
  website             text,
  -- PIC
  pic_name            text NOT NULL,
  pic_position        text NOT NULL,
  pic_nip             text,
  pic_email           text NOT NULL,
  pic_whatsapp        text NOT NULL,
  pic_phone_alt       text,
  best_contact_time   text,
  principal_name      text,
  principal_phone     text,
  -- Kebutuhan
  student_count       integer NOT NULL CHECK (student_count BETWEEN 1 AND 100000),
  teacher_count       integer NOT NULL CHECK (teacher_count BETWEEN 1 AND 10000),
  class_count         integer NOT NULL CHECK (class_count BETWEEN 1 AND 1000),
  school_days         smallint NOT NULL CHECK (school_days IN (5,6)),
  attendance_method   text NOT NULL,
  has_wa_number       text NOT NULL,
  parent_wa_estimate  text,
  interested_features text[] NOT NULL DEFAULT '{}',
  start_target        text NOT NULL,
  want_demo           boolean NOT NULL DEFAULT false,
  demo_preference     text,
  notes               text,
  source              text,
  -- Persetujuan & jejak
  consent_data        boolean NOT NULL CHECK (consent_data),
  consent_contact     boolean NOT NULL CHECK (consent_contact),
  ip                  text,
  user_agent          text,
  handled_note        text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX school_registrations_status_created_idx ON school_registrations (status, created_at DESC);
CREATE INDEX school_registrations_email_idx ON school_registrations (lower(pic_email), created_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eduattend_app') THEN
    REVOKE ALL ON school_registrations FROM eduattend_app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eduattend_system') THEN
    GRANT SELECT, INSERT, UPDATE ON school_registrations TO eduattend_system;
  END IF;
END $$;
