-- Isolasi tenant lewat Row-Level Security.
-- Aplikasi memakai role `eduattend_app` (TANPA BYPASSRLS) dan wajib menjalankan
--   SELECT set_config('app.tenant_id', '<uuid>', true)
-- di awal setiap transaksi (lihat PrismaService.forTenant).
-- Role `eduattend_system` (BYPASSRLS) hanya dipakai untuk login, modul platform, dan worker pemindai antrean.

CREATE OR REPLACE FUNCTION app_tenant_id() RETURNS uuid
LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'subscriptions', 'subscription_events', 'payments',
    'users', 'teacher_profiles',
    'academic_years', 'semesters', 'school_classes', 'subjects',
    'student_profiles', 'parent_contacts', 'enrollments', 'academic_calendar',
    'teaching_assignments', 'teaching_schedules', 'schedule_changes', 'homeroom_assignments',
    'teacher_attendance', 'daily_attendance', 'lesson_sessions', 'lesson_records', 'attendance_revisions',
    'grade_categories', 'grade_records', 'grade_history',
    'school_settings', 'notification_templates', 'notification_queue', 'notification_attempts',
    'audit_logs'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (tenant_id = app_tenant_id()) WITH CHECK (tenant_id = app_tenant_id())', t);
  END LOOP;
END $$;

-- Tabel tenants: tiap sekolah hanya melihat baris miliknya.
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenants USING (id = app_tenant_id()) WITH CHECK (id = app_tenant_id());

-- Hak akses tabel untuk role aplikasi (hanya bila role sudah dibuat oleh db/init/00-roles.sh)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eduattend_app') THEN
    GRANT USAGE ON SCHEMA public TO eduattend_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO eduattend_app;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO eduattend_app;
    REVOKE ALL ON platform_settings FROM eduattend_app;
    REVOKE INSERT, DELETE ON tenants FROM eduattend_app;
    REVOKE INSERT, UPDATE, DELETE ON subscription_plans, subscriptions, subscription_events, payments FROM eduattend_app;
    REVOKE UPDATE, DELETE ON audit_logs, attendance_revisions, grade_history, schedule_changes, notification_attempts FROM eduattend_app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eduattend_system') THEN
    GRANT USAGE ON SCHEMA public TO eduattend_system;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO eduattend_system;
  END IF;
END $$;

-- Paket awal. Harga dan kuota hanyalah nilai awal: atur lewat dasbor pengelola platform.
INSERT INTO subscription_plans (code, name, price_idr, max_students, max_users, wa_quota_monthly, features) VALUES
  ('TRIAL',    'Percobaan', 0, 300,  30,  200,  '{"export": true}'),
  ('STANDARD', 'Standar',   0, 1000, 100, 3000, '{"export": true}');
