-- Hari ajar per sekolah (ISO: Senin=1 ... Minggu=7). Bawaan Senin-Jumat; Sabtu/Minggu libur.
ALTER TABLE school_settings
  ADD COLUMN IF NOT EXISTS teaching_days smallint[] NOT NULL DEFAULT ARRAY[1,2,3,4,5]::smallint[];
ALTER TABLE school_settings DROP CONSTRAINT IF EXISTS school_settings_teaching_days_chk;
ALTER TABLE school_settings
  ADD CONSTRAINT school_settings_teaching_days_chk
  CHECK (cardinality(teaching_days) BETWEEN 1 AND 7 AND teaching_days <@ ARRAY[1,2,3,4,5,6,7]::smallint[]);

-- Sambungan WhatsApp per sekolah: nomor sekolah (tenants.phone) + ID nomor di WhatsApp Business Platform.
ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS wa_phone_number_id text,
  ADD COLUMN IF NOT EXISTS wa_status text NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS wa_connected_at timestamptz;
ALTER TABLE tenants DROP CONSTRAINT IF EXISTS tenants_wa_status_chk;
ALTER TABLE tenants ADD CONSTRAINT tenants_wa_status_chk CHECK (wa_status IN ('NONE','PENDING','CONNECTED'));
CREATE UNIQUE INDEX IF NOT EXISTS tenants_wa_phone_number_id_uq ON tenants (wa_phone_number_id) WHERE wa_phone_number_id IS NOT NULL;
