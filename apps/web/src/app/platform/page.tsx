'use client';
import Link from 'next/link';
import { useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ErrorBox, LoadingBlock, PageHeader, StatCard } from '@/components/ui';
import { AreaChart, BarChart, CountUp, Donut, Meter, Panel } from '@/components/charts';
import { Icon } from '@/components/icons';
import { SchoolActions, STATE, StateBadge, daysText, rp, type State } from '@/components/platform/parts';
import { fmtDay } from '@/lib/format';

const COLORS = ['#0E7C7B', '#F5A524', '#2F5FD0', '#6B4F9E', '#C23A32', '#52686B', '#14958F', '#E09100'];
const short = (s: string, n = 14) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const dm = (iso: string) => { const [, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}`; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export default function PlatformHome() {
  const { me } = useAuth();
  const o = useApi<any>('/platform/overview');
  if (me && me.user.role !== 'PLATFORM_ADMIN') return <div className="card">Halaman ini khusus Super Admin.</div>;
  if (o.loading && !o.data) return <LoadingBlock />;
  if (o.error || !o.data) return <ErrorBox message={o.error ?? 'Gagal memuat'} onRetry={o.reload} />;
  const d = o.data;
  const k = d.kpi;

  // 6 bulan terakhir (isi 0 bila kosong)
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => { const x = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - i), 1)); return { key: `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}`, label: MONTHS[x.getUTCMonth()] }; });
  const incomeMap = new Map<string, number>(d.income.map((x: any) => [x.month, x.amount]));
  const incomeTotal = d.income.reduce((a: number, x: any) => a + x.amount, 0);

  return (
    <>
      <PageHeader title="Pusat kendali SABWA" subtitle="Pantau semua sekolah, masa layanan, pendaftar, dan aktivitas dalam satu layar."
        actions={<>
          <Link href="/platform/pendaftar" className="btn-ghost"><Icon name="list" size={18} />Pendaftar{k.registrationsNew > 0 ? ` (${k.registrationsNew} baru)` : ''}</Link>
          <Link href="/platform/sekolah?baru=1" className="btn-primary"><Icon name="plus" size={18} />Tambah sekolah</Link>
        </>} />

      {/* Sorotan */}
      <section className="rise relative overflow-hidden rounded-[32px] text-white p-6 sm:p-8 mb-6 shadow-lift" style={{ background: 'linear-gradient(135deg,#0E7C7B 0%,#0A4F55 55%,#06363B 100%)' }}>
        <div className="absolute inset-0 grid-lines opacity-60" aria-hidden="true" />
        <div className="blob absolute -top-20 -right-16 w-80 h-80 rounded-full bg-accent/30 blur-3xl" aria-hidden="true" />
        <div className="relative grid sm:grid-cols-[1fr_auto] gap-6 items-center">
          <div>
            <p className="text-[#CFE6E4] font-semibold">Selamat datang, Super Admin</p>
            <p className="font-display text-3xl sm:text-5xl font-extrabold leading-tight mt-1"><CountUp value={k.active} /> <span className="text-xl sm:text-2xl font-bold text-[#CFE6E4]">dari {k.schools} sekolah aktif</span></p>
            <div className="flex flex-wrap gap-2 mt-4">
              {k.needsAction > 0 && <span className="rounded-full bg-[#FF8B83]/25 border border-[#FF8B83]/50 px-3 py-1.5 text-sm font-bold flex items-center gap-2"><Icon name="alert" size={15} />{k.needsAction} sekolah menunggu keputusan</span>}
              {k.expiringSoon > 0 && <span className="rounded-full bg-accent/25 border border-accent/50 px-3 py-1.5 text-sm font-bold flex items-center gap-2"><Icon name="clock" size={15} />{k.expiringSoon} segera berakhir</span>}
              {k.pending > 0 && <span className="rounded-full bg-white/15 border border-white/30 px-3 py-1.5 text-sm font-bold flex items-center gap-2"><Icon name="school" size={15} />{k.pending} menunggu aktivasi</span>}
              {k.needsAction + k.expiringSoon + k.pending === 0 && <span className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold flex items-center gap-2"><Icon name="check" size={15} />Tidak ada yang perlu ditindak</span>}
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-3 glass rounded-3xl p-4">
            <Icon name="shield" size={34} className="text-accent" />
            <div className="text-sm leading-snug max-w-[210px]">Sistem <b>tidak pernah</b> menonaktifkan sekolah otomatis. Keputusan ada di tangan Anda.</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Sekolah aktif" value={<CountUp value={k.active} />} icon="school" tone="green" hint={`${k.schools} terdaftar`} />
        <StatCard label="Menunggu aktivasi" value={<CountUp value={k.pending} />} icon="clock" tone="blue" hint="belum dibayar/diaktifkan" />
        <StatCard label="Segera berakhir" value={<CountUp value={k.expiringSoon} />} icon="alert" tone="amber" hint="sisa 30 hari atau kurang" />
        <StatCard label="Perlu keputusan" value={<CountUp value={k.needsAction} />} icon="bell" tone="red" hint="lewat jatuh tempo" />
        <StatCard label="Siswa aktif" value={<CountUp value={k.students} />} icon="users" tone="green" />
        <StatCard label="Guru" value={<CountUp value={k.teachers} />} icon="user" tone="blue" />
        <StatCard label="Kelas" value={<CountUp value={k.classes} />} icon="layers" tone="amber" />
        <StatCard label="Akun pengguna" value={<CountUp value={k.users} />} icon="shield" tone="green" />
      </div>

      {/* Perlu tindakan */}
      <Panel title="Perlu tindakan" subtitle="Jatuh tempo dan sekolah yang menunggu aktivasi" icon="bell" className="mb-6">
        {d.attention.length === 0 ? (
          <div className="text-center py-8 text-muted"><span className="inline-flex w-14 h-14 rounded-full bg-brand-tint text-brand-dark items-center justify-center mb-3"><Icon name="check" size={28} stroke={2.6} /></span><p className="font-bold">Semua sekolah aman.</p><p className="text-sm">Tidak ada jatuh tempo dalam 30 hari ke depan.</p></div>
        ) : (
          <ul className="divide-y divide-line">
            {d.attention.map((a: any) => {
              const st = a.state as State;
              const decide = st === 'PERLU_KONFIRMASI' || st === 'JATUH_TEMPO';
              return (
                <li key={a.tenantId} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ background: STATE[st].color + '22', color: STATE[st].color }}><Icon name={st === 'MENUNGGU_AKTIVASI' ? 'school' : st === 'SEGERA_BERAKHIR' ? 'clock' : 'alert'} size={21} /></span>
                    <div className="min-w-0">
                      <Link href={`/platform/sekolah/${a.tenantId}`} className="font-bold hover:text-brand truncate block">{a.name}</Link>
                      <div className="text-sm text-muted flex flex-wrap items-center gap-x-2 gap-y-1"><StateBadge state={st} /><span>{daysText(st, a.daysLeft)}</span>{a.endsAt && <span>· {fmtDay(a.endsAt)}</span>}</div>
                    </div>
                  </div>
                  {decide ? <SchoolActions row={{ id: a.tenantId, name: a.name, state: st }} onChanged={o.reload} />
                    : <Link href={`/platform/sekolah/${a.tenantId}`} className="btn-ghost !min-h-[40px] !px-3 !text-sm">{st === 'MENUNGGU_AKTIVASI' ? 'Buka & aktifkan' : 'Buka detail'}</Link>}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {/* Grafik */}
      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <Panel title="Status sekolah" subtitle="Berdasarkan masa layanan" icon="pie">
          <div className="flex flex-col items-center gap-4">
            <Donut size={190} stroke={28} data={d.states.map((s: any) => ({ label: STATE[s.state as State].label, value: s.count, color: STATE[s.state as State].color }))}
              center={<div className="text-center"><div className="font-display text-3xl font-extrabold">{k.schools}</div><div className="text-xs text-muted font-semibold">sekolah</div></div>} />
            <ul className="w-full grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
              {d.states.map((s: any) => <li key={s.state} className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: STATE[s.state as State].color }} /><span className="truncate">{STATE[s.state as State].label}</span><b className="ml-auto tabular-nums">{s.count}</b></li>)}
            </ul>
          </div>
        </Panel>
        <Panel title="Tren kehadiran seluruh sekolah" subtitle="21 hari terakhir, % hadir" icon="trend" className="lg:col-span-2">
          <AreaChart height={250} yMax={100} points={d.attendanceTrend.map((p: any) => ({ label: dm(p.date), value: p.rate }))} />
        </Panel>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <Panel title="Kehadiran per sekolah" subtitle="30 hari terakhir, % hadir" icon="chart">
          {d.schoolAttendance.length ? <BarChart height={170} data={d.schoolAttendance.map((s: any, i: number) => ({ label: short(s.name.replace(/^(SMP Negeri|SMP|SMA|SMK)\s*/, ''), 12), value: s.rate ?? 0, color: COLORS[i % COLORS.length] }))} /> : <p className="text-muted text-sm py-10 text-center">Belum ada data absensi.</p>}
        </Panel>
        <Panel title="Siswa per sekolah" subtitle="Siswa aktif" icon="users">
          <BarChart height={170} data={d.studentsPerSchool.map((s: any, i: number) => ({ label: short(s.name.replace(/^(SMP Negeri|SMP|SMA|SMK)\s*/, ''), 12), value: s.students, color: COLORS[(i + 2) % COLORS.length] }))} />
        </Panel>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        <Panel title="Pendapatan tercatat" subtitle={`6 bulan terakhir · total ${rp(incomeTotal)}`} icon="award">
          {incomeTotal > 0 ? <BarChart height={140} data={months.map((m, i) => ({ label: m.label, value: Math.round(((incomeMap.get(m.key) ?? 0) / 1_000_000) * 10) / 10, color: COLORS[i % COLORS.length] }))} /> : <p className="text-muted text-sm py-10 text-center">Isi nominal saat aktivasi/perpanjangan agar grafik ini terisi. Satuan: juta rupiah.</p>}
          {incomeTotal > 0 && <p className="text-xs text-muted mt-2">Satuan: juta rupiah</p>}
        </Panel>
        <Panel title="Pendaftar PIC" subtitle="8 minggu terakhir" icon="list">
          {d.registrationsWeekly.length ? <BarChart height={140} data={d.registrationsWeekly.map((w: any, i: number) => ({ label: dm(w.week), value: w.count, color: COLORS[(i + 1) % COLORS.length] }))} /> : <p className="text-muted text-sm py-10 text-center">Belum ada pendaftar.</p>}
        </Panel>
        <Panel title="Mesin WhatsApp" subtitle="Antrean & pengiriman" icon="chat">
          <div className="space-y-4 pt-1">
            <Meter label="Terkirim bulan ini" value={d.system.whatsappSentThisMonth} percent={Math.min(100, d.system.whatsappSentThisMonth)} />
            <Meter label="Antrean menunggu" value={d.system.queuePending} percent={Math.min(100, d.system.queuePending)} color="#F5A524" />
            <Meter label="Gagal 24 jam terakhir" value={d.system.failedLast24h} percent={Math.min(100, d.system.failedLast24h * 10)} color="#C23A32" />
          </div>
        </Panel>
      </div>
    </>
  );
}
