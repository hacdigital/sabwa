'use client';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Icon } from '../icons';
import { post, ApiError } from '@/lib/api';
import { BRAND } from '@/lib/brand';

const PROVINSI = ['Aceh', 'Sumatera Utara', 'Sumatera Barat', 'Riau', 'Kepulauan Riau', 'Jambi', 'Sumatera Selatan', 'Kepulauan Bangka Belitung', 'Bengkulu', 'Lampung', 'DKI Jakarta', 'Jawa Barat', 'Banten', 'Jawa Tengah', 'DI Yogyakarta', 'Jawa Timur', 'Bali', 'Nusa Tenggara Barat', 'Nusa Tenggara Timur', 'Kalimantan Barat', 'Kalimantan Tengah', 'Kalimantan Selatan', 'Kalimantan Timur', 'Kalimantan Utara', 'Sulawesi Utara', 'Gorontalo', 'Sulawesi Tengah', 'Sulawesi Barat', 'Sulawesi Selatan', 'Sulawesi Tenggara', 'Maluku', 'Maluku Utara', 'Papua', 'Papua Barat', 'Papua Selatan', 'Papua Tengah', 'Papua Pegunungan', 'Papua Barat Daya'];
const LEVELS: [string, string][] = [['SD_MI', 'SD / MI'], ['SMP_MTS', 'SMP / MTs'], ['SMA_MA', 'SMA / MA'], ['SMK', 'SMK'], ['PONDOK', 'Pondok pesantren'], ['LAINNYA', 'Lainnya']];
const POSITIONS: [string, string][] = [['KEPALA_SEKOLAH', 'Kepala sekolah'], ['WAKIL_KEPALA', 'Wakil kepala sekolah'], ['OPERATOR', 'Operator sekolah'], ['TATA_USAHA', 'Tata usaha'], ['GURU', 'Guru'], ['YAYASAN', 'Pengurus yayasan'], ['LAINNYA', 'Lainnya']];
const METHODS: [string, string][] = [['KERTAS', 'Buku / kertas'], ['EXCEL', 'Excel / spreadsheet'], ['FINGERPRINT', 'Mesin sidik jari'], ['APLIKASI_LAIN', 'Aplikasi lain'], ['BELUM_ADA', 'Belum ada sistem']];
const FEATURES: [string, string, string][] = [['ABSENSI_HARIAN', 'Absensi harian', 'cal'], ['ABSENSI_MAPEL', 'Absensi per mapel', 'book'], ['ABSENSI_GURU', 'Absensi guru', 'user'], ['NILAI', 'Nilai & rapor', 'award'], ['WHATSAPP', 'Notifikasi WhatsApp', 'chat'], ['LAPORAN', 'Laporan & ekspor', 'chart'], ['JADWAL', 'Jadwal pelajaran', 'clock'], ['IMPOR_DATA', 'Impor data CSV', 'download']];
const WA: [string, string][] = [['SUDAH', 'Sudah punya nomor WA sekolah'], ['RENCANA', 'Berencana menyiapkan'], ['BELUM', 'Belum punya'], ['TIDAK_TAHU', 'Belum tahu']];
const PARENT: [string, string][] = [['LT25', 'Kurang dari 25%'], ['25_50', '25–50%'], ['50_75', '50–75%'], ['GT75', 'Lebih dari 75%'], ['TIDAK_TAHU', 'Belum tahu']];
const START: [string, string][] = [['SEGERA', 'Secepatnya'], ['1_BULAN', 'Dalam 1 bulan'], ['SEMESTER_DEPAN', 'Semester depan'], ['TAHUN_AJARAN_BARU', 'Tahun ajaran baru'], ['MASIH_MENJAJAKI', 'Masih menjajaki']];
const TIMES: [string, string][] = [['PAGI', 'Pagi (08–11)'], ['SIANG', 'Siang (11–15)'], ['SORE', 'Sore (15–18)'], ['KAPAN_SAJA', 'Kapan saja']];
const SOURCES: [string, string][] = [['INSTAGRAM', 'Instagram / media sosial'], ['REKOMENDASI', 'Rekomendasi rekan'], ['GOOGLE', 'Pencarian Google'], ['WHATSAPP', 'WhatsApp'], ['LAINNYA', 'Lainnya']];

type F = Record<string, any>;
const INIT: F = { schoolName: '', npsn: '', schoolLevel: '', ownership: '', accreditation: '', address: '', province: '', city: '', district: '', postalCode: '', schoolPhone: '', schoolEmail: '', website: '',
  picName: '', picPosition: '', picNip: '', picEmail: '', picWhatsapp: '', picPhoneAlt: '', bestContactTime: '', principalName: '', principalPhone: '',
  studentCount: '', teacherCount: '', classCount: '', schoolDays: '', attendanceMethod: '', hasWaNumber: '', parentWaEstimate: '', interestedFeatures: [], startTarget: '', wantDemo: true, demoPreference: '', notes: '', source: '', consentData: false, consentContact: false, companyFax: '' };

const STEPS = [{ t: 'Data sekolah', i: 'school' }, { t: 'Data PIC', i: 'user' }, { t: 'Kebutuhan', i: 'target' }, { t: 'Tinjau & kirim', i: 'send' }];
const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const phoneOk = (s: string) => /^(\+?62|0)8\d{7,12}$/.test(s.replace(/[\s-]/g, ''));
const intIn = (s: string, a: number, b: number) => /^\d+$/.test(s) && +s >= a && +s <= b;

function validate(step: number, f: F): Record<string, string> {
  const e: Record<string, string> = {};
  const req = (k: string, m: string) => { if (!String(f[k]).trim()) e[k] = m; };
  if (step === 0) {
    req('schoolName', 'Nama sekolah wajib diisi'); if (f.schoolName.trim() && f.schoolName.trim().length < 3) e.schoolName = 'Nama sekolah terlalu pendek';
    if (!/^\d{8}$/.test(f.npsn)) e.npsn = 'NPSN terdiri dari 8 angka';
    req('schoolLevel', 'Pilih jenjang'); req('ownership', 'Pilih status sekolah'); req('accreditation', 'Pilih akreditasi');
    req('address', 'Alamat wajib diisi'); req('province', 'Pilih provinsi'); req('city', 'Kota/kabupaten wajib diisi'); req('district', 'Kecamatan wajib diisi');
    if (!/^\d{5}$/.test(f.postalCode)) e.postalCode = 'Kode pos terdiri dari 5 angka';
    if (!f.schoolPhone.trim()) e.schoolPhone = 'Nomor WhatsApp sekolah wajib diisi';
    else if (!/^[\d\s+()-]{8,20}$/.test(f.schoolPhone)) e.schoolPhone = 'Nomor tidak valid';
    if (f.schoolEmail && !emailOk(f.schoolEmail)) e.schoolEmail = 'Format email tidak valid';
    if (f.website && !/^https?:\/\/\S+\.\S+/.test(f.website)) e.website = 'Awali dengan http:// atau https://';
  }
  if (step === 1) {
    req('picName', 'Nama PIC wajib diisi'); req('picPosition', 'Pilih jabatan');
    if (!emailOk(f.picEmail)) e.picEmail = 'Format email tidak valid';
    if (!phoneOk(f.picWhatsapp)) e.picWhatsapp = 'Gunakan nomor WhatsApp, contoh 08123456789';
    if (f.picPhoneAlt && !phoneOk(f.picPhoneAlt)) e.picPhoneAlt = 'Nomor tidak valid';
    if (f.principalPhone && !phoneOk(f.principalPhone)) e.principalPhone = 'Nomor tidak valid';
    req('bestContactTime', 'Pilih waktu yang nyaman dihubungi');
  }
  if (step === 2) {
    if (!intIn(f.studentCount, 1, 100000)) e.studentCount = 'Isi jumlah siswa (angka)';
    if (!intIn(f.teacherCount, 1, 10000)) e.teacherCount = 'Isi jumlah guru (angka)';
    if (!intIn(f.classCount, 1, 1000)) e.classCount = 'Isi jumlah kelas (angka)';
    req('schoolDays', 'Pilih hari belajar'); req('attendanceMethod', 'Pilih cara absensi saat ini'); req('hasWaNumber', 'Pilih salah satu'); req('parentWaEstimate', 'Pilih perkiraan'); req('startTarget', 'Pilih target mulai');
    if (f.interestedFeatures.length === 0) e.interestedFeatures = 'Pilih minimal satu fitur';
  }
  if (step === 3) {
    if (!f.consentData) e.consentData = 'Persetujuan ini wajib';
    if (!f.consentContact) e.consentContact = 'Persetujuan ini wajib';
  }
  return e;
}

function Err({ m }: { m?: string }) { return m ? <span className="text-xs font-semibold text-st-alpa mt-1 flex items-center gap-1" role="alert"><Icon name="alert" size={13} />{m}</span> : null; }

function Chips({ options, value, onChange, error }: { options: [string, string][]; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="radiogroup">
        {options.map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)}
            className={`min-h-[44px] px-4 rounded-2xl text-sm font-bold border-[1.5px] transition ${value === k ? 'bg-brand-dark text-white border-brand-dark shadow-glow' : 'bg-surface border-[#B9CFCC] hover:border-brand'}`}>{l}</button>
        ))}
      </div>
      <Err m={error} />
    </div>
  );
}

function Q({ label, hint, error, children, req = true }: { label: string; hint?: string; error?: string; children: ReactNode; req?: boolean }) {
  return (
    <div>
      <span className="label">{label}{req ? <span className="text-st-alpa"> *</span> : <span className="text-muted font-medium"> (opsional)</span>}</span>
      {children}
      {hint && !error && <span className="text-xs text-muted mt-1 block">{hint}</span>}
      <Err m={error} />
    </div>
  );
}

export function PicForm() {
  const [step, setStep] = useState(0);
  const [f, setF] = useState<F>(INIT);
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const set = (k: string, v: any) => { setF((p) => ({ ...p, [k]: v })); if (err[k]) setErr((p) => { const n = { ...p }; delete n[k]; return n; }); };
  const txt = (k: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className="input" value={f[k]} onChange={(e) => set(k, e.target.value)} aria-invalid={!!err[k]} {...props} />
  );
  const top = () => document.getElementById('pic-form-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const next = () => { const e = validate(step, f); setErr(e); if (Object.keys(e).length) { top(); return; } setStep(step + 1); top(); };
  const back = () => { setStep(step - 1); setErr({}); top(); };

  const submit = async () => {
    const e = validate(3, f); setErr(e); if (Object.keys(e).length) return;
    for (const s of [0, 1, 2]) { const ee = validate(s, f); if (Object.keys(ee).length) { setErr(ee); setStep(s); top(); return; } }
    setBusy(true); setFail('');
    try {
      const body: F = { ...f, studentCount: +f.studentCount, teacherCount: +f.teacherCount, classCount: +f.classCount, schoolDays: +f.schoolDays };
      for (const k of Object.keys(body)) if (body[k] === '') delete body[k];
      const r = await post('/public/registrations', body);
      setDone(r.refCode);
    } catch (x) {
      setFail(x instanceof ApiError ? x.message : 'Tidak dapat menghubungi server. Periksa koneksi internet Anda lalu coba lagi.');
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <div className="card text-center py-12 pop">
        <span className="inline-flex w-20 h-20 rounded-full items-center justify-center text-white shadow-glow" style={{ background: 'linear-gradient(135deg,#14958F,#0A5F63)' }}><Icon name="check" size={40} stroke={3} /></span>
        <h2 className="font-display text-3xl font-extrabold mt-6">Pendaftaran diterima</h2>
        <p className="text-muted mt-3 max-w-md mx-auto leading-relaxed">Terima kasih. Data PIC sekolah Anda sudah kami terima dan akan ditinjau. Kami akan menghubungi melalui WhatsApp atau email yang Anda isi.</p>
        <div className="mt-6 inline-block rounded-2xl bg-brand-soft border-2 border-dashed border-brand px-6 py-4">
          <p className="text-xs font-bold text-muted">Kode pendaftaran Anda</p>
          <p className="font-display text-2xl font-extrabold tracking-wider text-brand-dark select-all">{done}</p>
        </div>
        <p className="text-sm text-muted mt-3">Simpan kode ini bila Anda perlu menanyakan status pendaftaran.</p>
        <div className="mt-8 flex flex-wrap gap-3 justify-center"><Link href="/" className="btn-ghost"><Icon name="home" size={18} />Kembali ke Beranda</Link><Link href="/tampilan" className="btn-primary"><Icon name="layers" size={18} />Lihat isi aplikasi</Link></div>
      </div>
    );
  }

  const review: [string, [string, string][]][] = [
    ['Sekolah', [['Nama', f.schoolName], ['NPSN', f.npsn], ['Jenjang', LEVELS.find((x) => x[0] === f.schoolLevel)?.[1] ?? ''], ['Alamat', `${f.address}, ${f.district}, ${f.city}, ${f.province} ${f.postalCode}`]]],
    ['PIC', [['Nama', f.picName], ['Jabatan', POSITIONS.find((x) => x[0] === f.picPosition)?.[1] ?? ''], ['Email', f.picEmail], ['WhatsApp', f.picWhatsapp]]],
    ['Kebutuhan', [['Siswa / guru / kelas', `${f.studentCount} / ${f.teacherCount} / ${f.classCount}`], ['Fitur', f.interestedFeatures.map((k: string) => FEATURES.find((x) => x[0] === k)?.[1]).join(', ')], ['Target mulai', START.find((x) => x[0] === f.startTarget)?.[1] ?? '']]],
  ];

  return (
    <div id="pic-form-top" className="scroll-mt-28">
      <ol className="grid grid-cols-4 gap-2 mb-6" aria-label="Langkah pendaftaran">
        {STEPS.map((s, i) => (
          <li key={s.t} className="flex flex-col items-center text-center gap-1.5" aria-current={i === step ? 'step' : undefined}>
            <span className={`w-11 h-11 rounded-2xl flex items-center justify-center transition ${i < step ? 'bg-brand text-white' : i === step ? 'text-white shadow-glow' : 'bg-surface border border-line text-muted'}`} style={i === step ? { background: 'linear-gradient(135deg,#14958F,#0A5F63)' } : undefined}>
              {i < step ? <Icon name="check" size={20} stroke={3} /> : <Icon name={s.i} size={20} />}
            </span>
            <span className={`text-[11px] sm:text-xs font-bold ${i === step ? 'text-brand-dark' : 'text-muted'}`}>{s.t}</span>
          </li>
        ))}
      </ol>

      <form className="card space-y-5" noValidate onSubmit={(e) => { e.preventDefault(); step < 3 ? next() : submit(); }}>
        {/* honeypot: disembunyikan dari pengguna */}
        <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', height: 0, overflow: 'hidden' }}>
          <label>Fax perusahaan<input tabIndex={-1} autoComplete="off" value={f.companyFax} onChange={(e) => set('companyFax', e.target.value)} /></label>
        </div>

        {step === 0 && (<>
          <h2 className="font-display text-2xl font-extrabold">Data sekolah</h2>
          <Q label="Nama sekolah" error={err.schoolName}>{txt('schoolName', { placeholder: 'Contoh: SMP Negeri 1 Contoh', autoComplete: 'organization' })}</Q>
          <div className="grid sm:grid-cols-2 gap-4">
            <Q label="NPSN" hint="8 angka, bisa dicek di dapo.kemdikbud.go.id" error={err.npsn}>{txt('npsn', { inputMode: 'numeric', maxLength: 8, placeholder: '12345678' })}</Q>
            <Q label="Status sekolah" error={err.ownership}><Chips options={[['NEGERI', 'Negeri'], ['SWASTA', 'Swasta']]} value={f.ownership} onChange={(v) => set('ownership', v)} /></Q>
          </div>
          <Q label="Jenjang" error={err.schoolLevel}><Chips options={LEVELS} value={f.schoolLevel} onChange={(v) => set('schoolLevel', v)} /></Q>
          <Q label="Akreditasi" error={err.accreditation}><Chips options={[['A', 'A'], ['B', 'B'], ['C', 'C'], ['BELUM', 'Belum terakreditasi']]} value={f.accreditation} onChange={(v) => set('accreditation', v)} /></Q>
          <Q label="Alamat lengkap" error={err.address}>{txt('address', { placeholder: 'Jalan, nomor, desa/kelurahan', autoComplete: 'street-address' })}</Q>
          <div className="grid sm:grid-cols-2 gap-4">
            <Q label="Provinsi" error={err.province}><select className="input" value={f.province} onChange={(e) => set('province', e.target.value)}><option value="">Pilih provinsi…</option>{PROVINSI.map((p) => <option key={p}>{p}</option>)}</select></Q>
            <Q label="Kota / kabupaten" error={err.city}>{txt('city')}</Q>
            <Q label="Kecamatan" error={err.district}>{txt('district')}</Q>
            <Q label="Kode pos" error={err.postalCode}>{txt('postalCode', { inputMode: 'numeric', maxLength: 5 })}</Q>
            <Q label="Nomor telepon/WhatsApp sekolah" hint="Nomor ini dipakai untuk mengirim pesan ke orang tua. Gunakan nomor yang aktif dan dipegang pihak sekolah. Setelah sekolah diaktifkan, nomor ini disambungkan ke layanan WhatsApp." error={err.schoolPhone}>{txt('schoolPhone', { inputMode: 'tel' })}</Q>
            <Q label="Email sekolah" req={false} error={err.schoolEmail}>{txt('schoolEmail', { type: 'email', inputMode: 'email' })}</Q>
          </div>
          <Q label="Situs web sekolah" req={false} error={err.website}>{txt('website', { placeholder: 'https://', inputMode: 'url' })}</Q>
        </>)}

        {step === 1 && (<>
          <h2 className="font-display text-2xl font-extrabold">Data PIC (penanggung jawab)</h2>
          <p className="text-sm text-muted -mt-3">PIC adalah orang yang kami hubungi untuk menyiapkan akun dan data awal sekolah.</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <Q label="Nama lengkap PIC" error={err.picName}>{txt('picName', { autoComplete: 'name' })}</Q>
            <Q label="NIP / NUPTK" req={false}>{txt('picNip', { inputMode: 'numeric' })}</Q>
            <Q label="Email PIC" error={err.picEmail}>{txt('picEmail', { type: 'email', inputMode: 'email', autoComplete: 'email' })}</Q>
            <Q label="Nomor WhatsApp PIC" hint="Nomor yang aktif di WhatsApp" error={err.picWhatsapp}>{txt('picWhatsapp', { inputMode: 'tel', placeholder: '08123456789', autoComplete: 'tel' })}</Q>
            <Q label="Nomor alternatif" req={false} error={err.picPhoneAlt}>{txt('picPhoneAlt', { inputMode: 'tel' })}</Q>
          </div>
          <Q label="Jabatan" error={err.picPosition}><Chips options={POSITIONS} value={f.picPosition} onChange={(v) => set('picPosition', v)} /></Q>
          <Q label="Waktu nyaman dihubungi" error={err.bestContactTime}><Chips options={TIMES} value={f.bestContactTime} onChange={(v) => set('bestContactTime', v)} /></Q>
          <div className="grid sm:grid-cols-2 gap-4">
            <Q label="Nama kepala sekolah" req={false}>{txt('principalName')}</Q>
            <Q label="Nomor kepala sekolah" req={false} error={err.principalPhone}>{txt('principalPhone', { inputMode: 'tel' })}</Q>
          </div>
        </>)}

        {step === 2 && (<>
          <h2 className="font-display text-2xl font-extrabold">Kebutuhan sekolah</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <Q label="Jumlah siswa" error={err.studentCount}>{txt('studentCount', { inputMode: 'numeric' })}</Q>
            <Q label="Jumlah guru" error={err.teacherCount}>{txt('teacherCount', { inputMode: 'numeric' })}</Q>
            <Q label="Jumlah kelas" error={err.classCount}>{txt('classCount', { inputMode: 'numeric' })}</Q>
          </div>
          <Q label="Hari belajar per pekan" error={err.schoolDays}><Chips options={[['5', '5 hari'], ['6', '6 hari']]} value={String(f.schoolDays)} onChange={(v) => set('schoolDays', v)} /></Q>
          <Q label="Cara absensi saat ini" error={err.attendanceMethod}><Chips options={METHODS} value={f.attendanceMethod} onChange={(v) => set('attendanceMethod', v)} /></Q>
          <Q label="Nomor WhatsApp khusus sekolah" error={err.hasWaNumber}><Chips options={WA} value={f.hasWaNumber} onChange={(v) => set('hasWaNumber', v)} /></Q>
          <Q label="Perkiraan orang tua yang memakai WhatsApp" error={err.parentWaEstimate}><Chips options={PARENT} value={f.parentWaEstimate} onChange={(v) => set('parentWaEstimate', v)} /></Q>
          <Q label="Fitur yang diminati" hint="Boleh pilih lebih dari satu" error={err.interestedFeatures}>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {FEATURES.map(([k, l, ic]) => { const on = f.interestedFeatures.includes(k); return (
                <button key={k} type="button" aria-pressed={on} onClick={() => set('interestedFeatures', on ? f.interestedFeatures.filter((x: string) => x !== k) : [...f.interestedFeatures, k])}
                  className={`flex items-center gap-3 min-h-[52px] px-4 rounded-2xl border-[1.5px] text-left font-bold text-sm transition ${on ? 'bg-brand-soft border-brand text-brand-dark' : 'bg-surface border-[#B9CFCC] hover:border-brand'}`}>
                  <Icon name={ic} size={18} /><span className="flex-1">{l}</span>{on && <Icon name="check" size={16} stroke={3} />}
                </button>); })}
            </div>
          </Q>
          <Q label="Target mulai memakai" error={err.startTarget}><Chips options={START} value={f.startTarget} onChange={(v) => set('startTarget', v)} /></Q>
          <label className="flex items-start gap-3 rounded-2xl bg-accent-soft p-4 cursor-pointer"><input type="checkbox" className="mt-1 w-5 h-5 accent-[#0E7C7B]" checked={f.wantDemo} onChange={(e) => set('wantDemo', e.target.checked)} /><span><span className="font-bold block">Saya ingin dijadwalkan demo</span><span className="text-sm text-muted">Kami tunjukkan aplikasi dengan data contoh.</span></span></label>
          {f.wantDemo && <Q label="Preferensi demo" req={false}>{txt('demoPreference', { placeholder: 'Contoh: online lewat video call, hari Selasa–Kamis' })}</Q>}
          <Q label={`Dari mana Anda mengenal ${BRAND.name}?`} req={false}><Chips options={SOURCES} value={f.source} onChange={(v) => set('source', v)} /></Q>
          <Q label="Catatan tambahan" req={false}><textarea className="input py-3 min-h-[110px]" maxLength={1000} value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Kendala absensi yang ingin diselesaikan, pertanyaan, atau hal lain." /></Q>
        </>)}

        {step === 3 && (<>
          <h2 className="font-display text-2xl font-extrabold">Tinjau & kirim</h2>
          <div className="grid gap-3">{review.map(([h, rows]) => (
            <div key={h} className="rounded-2xl border border-line p-4"><p className="font-extrabold text-brand-dark mb-2">{h}</p><dl className="grid gap-1.5 text-sm">{rows.map(([k, v]) => <div key={k} className="grid grid-cols-[130px_1fr] gap-2"><dt className="text-muted">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}</dl></div>))}</div>
          <div className="space-y-3">
            <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" className="mt-1 w-5 h-5 accent-[#0E7C7B]" checked={f.consentData} onChange={(e) => set('consentData', e.target.checked)} /><span className="text-sm">Saya menyatakan data di atas benar dan setuju data ini diproses oleh {BRAND.name} untuk keperluan pendaftaran sekolah.</span></label>
            <Err m={err.consentData} />
            <label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" className="mt-1 w-5 h-5 accent-[#0E7C7B]" checked={f.consentContact} onChange={(e) => set('consentContact', e.target.checked)} /><span className="text-sm">Saya bersedia dihubungi melalui WhatsApp, telepon, atau email terkait pendaftaran ini.</span></label>
            <Err m={err.consentContact} />
          </div>
          {fail && <div className="rounded-2xl bg-[#FDEDEC] text-[#8E2620] p-4 text-sm font-semibold flex gap-2" role="alert"><Icon name="alert" size={18} />{fail}</div>}
        </>)}

        {Object.keys(err).length > 0 && step < 3 && <p className="text-sm font-bold text-st-alpa" role="alert">Beberapa isian perlu diperbaiki, lihat tanda merah di atas.</p>}
        <div className="flex items-center justify-between gap-3 pt-2">
          {step > 0 ? <button type="button" className="btn-ghost" onClick={back}><Icon name="back" size={18} />Kembali</button> : <span />}
          {step < 3
            ? <button type="submit" className="btn-primary">Lanjut<Icon name="chevron" size={18} /></button>
            : <button type="submit" className="btn-accent" disabled={busy}>{busy ? 'Mengirim…' : <><Icon name="send" size={18} />Kirim pendaftaran</>}</button>}
        </div>
      </form>
    </div>
  );
}
