-- Uji isolasi tenant & constraint penting. Dijalankan oleh db/tests/run.sh
-- Setiap blok melempar exception bila asumsi keamanan dilanggar.
\set ON_ERROR_STOP on
\set QUIET on

-- ===== Bagian 1: setup via role system (bypass RLS) =====
\c :sys_url
TRUNCATE tenants CASCADE;
INSERT INTO tenants (id, slug, name) VALUES
  ('11111111-1111-1111-1111-111111111111', 'sekolah-a', 'Sekolah A'),
  ('22222222-2222-2222-2222-222222222222', 'sekolah-b', 'Sekolah B');
INSERT INTO academic_years (id, tenant_id, name, start_date, end_date, is_active) VALUES
  ('a0000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111', '2026/2027', '2026-07-13', '2027-06-30', true),
  ('b0000000-0000-0000-0000-00000000000b', '22222222-2222-2222-2222-222222222222', '2026/2027', '2026-07-13', '2027-06-30', true);
INSERT INTO student_profiles (id, tenant_id, nis, full_name) VALUES
  ('a1000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '1001', 'Siswa A1'),
  ('b1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', '1001', 'Siswa B1');

-- ===== Bagian 2: role aplikasi =====
\c :app_url

-- 2.1 Tanpa konteks tenant, tidak ada data yang terlihat
DO $$ BEGIN
  IF (SELECT count(*) FROM student_profiles) <> 0 THEN RAISE EXCEPTION 'GAGAL: data terlihat tanpa konteks tenant'; END IF;
END $$;

-- 2.2 Tenant A hanya melihat datanya
BEGIN;
SELECT set_config('app.tenant_id', '11111111-1111-1111-1111-111111111111', true);
DO $$ BEGIN
  IF (SELECT count(*) FROM student_profiles) <> 1 THEN RAISE EXCEPTION 'GAGAL: tenant A melihat jumlah siswa salah'; END IF;
  IF EXISTS (SELECT 1 FROM student_profiles WHERE full_name = 'Siswa B1') THEN RAISE EXCEPTION 'GAGAL: tenant A melihat siswa tenant B'; END IF;
  IF (SELECT count(*) FROM tenants) <> 1 THEN RAISE EXCEPTION 'GAGAL: tenant A melihat tenant lain'; END IF;
END $$;
-- 2.3 Tidak bisa mengubah data tenant lain
UPDATE student_profiles SET full_name = 'DIRETAS' WHERE id = 'b1000000-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF (SELECT count(*) FROM student_profiles WHERE full_name = 'DIRETAS') <> 0 THEN RAISE EXCEPTION 'GAGAL: UPDATE lintas tenant berhasil'; END IF;
END $$;
-- 2.4 Tidak bisa menyisipkan baris untuk tenant lain
DO $$ BEGIN
  BEGIN
    INSERT INTO student_profiles (tenant_id, full_name) VALUES ('22222222-2222-2222-2222-222222222222', 'Selundupan');
    RAISE EXCEPTION 'GAGAL: INSERT lintas tenant berhasil';
  EXCEPTION WHEN insufficient_privilege THEN NULL; -- diharapkan: pelanggaran kebijakan RLS
  END;
END $$;
ROLLBACK;

-- 2.5 Role aplikasi tidak bisa membuat tenant / mengubah paket / membaca platform_settings
DO $$ BEGIN
  BEGIN INSERT INTO tenants (slug, name) VALUES ('baru', 'Baru'); RAISE EXCEPTION 'GAGAL: app role bisa INSERT tenants';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM platform_settings; RAISE EXCEPTION 'GAGAL: app role bisa membaca platform_settings';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

-- 2.6 Audit log tidak dapat diubah / dihapus oleh aplikasi
BEGIN;
SELECT set_config('app.tenant_id', '11111111-1111-1111-1111-111111111111', true);
INSERT INTO audit_logs (tenant_id, action, entity) VALUES ('11111111-1111-1111-1111-111111111111', 'TEST', 'test');
DO $$ BEGIN
  BEGIN UPDATE audit_logs SET action = 'X'; RAISE EXCEPTION 'GAGAL: audit_logs dapat di-UPDATE';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;

-- 2.7 Bentrok jadwal guru dan kelas ditolak oleh database
BEGIN;
SELECT set_config('app.tenant_id', '11111111-1111-1111-1111-111111111111', true);
INSERT INTO users (id, tenant_id, email, password_hash, full_name, role) VALUES
  ('a2000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'g1@a.test', 'x', 'Guru 1', 'GURU');
INSERT INTO teacher_profiles (id, tenant_id, user_id) VALUES
  ('a3000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'a2000000-0000-0000-0000-000000000001');
INSERT INTO semesters (id, tenant_id, academic_year_id, name, start_date, end_date, is_active) VALUES
  ('a4000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-00000000000a', 'Ganjil', '2026-07-13', '2027-01-09', true);
INSERT INTO school_classes (id, tenant_id, academic_year_id, name, grade_level) VALUES
  ('a5000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-00000000000a', '8A', 8),
  ('a5000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-00000000000a', '8B', 8);
INSERT INTO subjects (id, tenant_id, code, name) VALUES
  ('a6000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MTK', 'Matematika'),
  ('a6000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'IPA', 'IPA');
INSERT INTO teaching_assignments (id, tenant_id, teacher_id, class_id, subject_id, semester_id) VALUES
  ('a7000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'a3000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-000000000001'),
  ('a7000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'a3000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000002', 'a6000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-000000000001'),
  ('a7000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'a3000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000002', 'a4000000-0000-0000-0000-000000000001');
INSERT INTO teaching_schedules (tenant_id, assignment_id, semester_id, teacher_id, class_id, subject_id, day_of_week, start_min, end_min) VALUES
  ('11111111-1111-1111-1111-111111111111', 'a7000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000001', 5, 420, 510);
-- guru yang sama, kelas lain, jam beririsan -> harus ditolak
DO $$ BEGIN
  BEGIN
    INSERT INTO teaching_schedules (tenant_id, assignment_id, semester_id, teacher_id, class_id, subject_id, day_of_week, start_min, end_min) VALUES
      ('11111111-1111-1111-1111-111111111111', 'a7000000-0000-0000-0000-000000000002', 'a4000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000002', 'a6000000-0000-0000-0000-000000000001', 5, 480, 540);
    RAISE EXCEPTION 'GAGAL: bentrok jadwal guru lolos';
  EXCEPTION WHEN exclusion_violation THEN NULL; END;
END $$;
-- jam berurutan (510-600) tidak bentrok -> harus lolos
INSERT INTO teaching_schedules (tenant_id, assignment_id, semester_id, teacher_id, class_id, subject_id, day_of_week, start_min, end_min) VALUES
  ('11111111-1111-1111-1111-111111111111', 'a7000000-0000-0000-0000-000000000002', 'a4000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000002', 'a6000000-0000-0000-0000-000000000001', 5, 510, 600);
ROLLBACK;

-- 2.8 Satu kelas hanya punya satu wali kelas aktif
BEGIN;
SELECT set_config('app.tenant_id', '11111111-1111-1111-1111-111111111111', true);
INSERT INTO users (id, tenant_id, email, password_hash, full_name, role) VALUES
  ('a2000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'g1@a.test', 'x', 'Guru 1', 'GURU'),
  ('a2000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'g2@a.test', 'x', 'Guru 2', 'GURU');
INSERT INTO teacher_profiles (id, tenant_id, user_id) VALUES
  ('a3000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'a2000000-0000-0000-0000-000000000001'),
  ('a3000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'a2000000-0000-0000-0000-000000000002');
INSERT INTO school_classes (id, tenant_id, academic_year_id, name, grade_level) VALUES
  ('a5000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-00000000000a', '8A', 8);
INSERT INTO homeroom_assignments (tenant_id, class_id, teacher_id, academic_year_id, created_by) VALUES
  ('11111111-1111-1111-1111-111111111111', 'a5000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', 'a2000000-0000-0000-0000-000000000001');
DO $$ BEGIN
  BEGIN
    INSERT INTO homeroom_assignments (tenant_id, class_id, teacher_id, academic_year_id, created_by) VALUES
      ('11111111-1111-1111-1111-111111111111', 'a5000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-00000000000a', 'a2000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'GAGAL: dua wali kelas aktif pada satu kelas';
  EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
ROLLBACK;

-- 2.9 Satu catatan absensi harian per siswa per tanggal
BEGIN;
SELECT set_config('app.tenant_id', '11111111-1111-1111-1111-111111111111', true);
INSERT INTO school_classes (id, tenant_id, academic_year_id, name, grade_level) VALUES
  ('a5000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'a0000000-0000-0000-0000-00000000000a', '8A', 8);
INSERT INTO daily_attendance (tenant_id, student_id, class_id, date, status, recorded_by) VALUES
  ('11111111-1111-1111-1111-111111111111', 'a1000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', '2026-10-30', 'HADIR', 'a1000000-0000-0000-0000-000000000001');
DO $$ BEGIN
  BEGIN
    INSERT INTO daily_attendance (tenant_id, student_id, class_id, date, status, recorded_by) VALUES
      ('11111111-1111-1111-1111-111111111111', 'a1000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', '2026-10-30', 'ALPA', 'a1000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'GAGAL: absensi harian ganda lolos';
  EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
ROLLBACK;

\echo 'SEMUA UJI DATABASE LULUS'
