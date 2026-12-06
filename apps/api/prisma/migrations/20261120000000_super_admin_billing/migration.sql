-- Masa layanan per semester (6 bulan). Sistem TIDAK menonaktifkan sekolah otomatis; hanya pengelola platform yang bisa.

CREATE TABLE service_periods (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('AKTIVASI', 'PERPANJANGAN', 'AKTIVASI_ULANG')),
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  amount_idr  integer CHECK (amount_idr IS NULL OR amount_idr >= 0),
  note        text,
  created_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX service_periods_tenant_idx ON service_periods (tenant_id, ends_at DESC);

-- Pendaftar yang sudah dibuatkan sekolahnya.
ALTER TABLE school_registrations ADD COLUMN tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL;
CREATE INDEX school_registrations_tenant_idx ON school_registrations (tenant_id) WHERE tenant_id IS NOT NULL;

-- Tabel platform: hanya role sistem. Role aplikasi (sekolah) tidak boleh menyentuhnya.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eduattend_app') THEN
    REVOKE ALL ON service_periods FROM eduattend_app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eduattend_system') THEN
    GRANT ALL ON service_periods TO eduattend_system;
  END IF;
END $$;
