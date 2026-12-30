'use client';
import Link from 'next/link';
import { useApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Icon } from '@/components/icons';
import { AreaChart, BarChart, CountUp, Donut, Meter, Panel, Ring } from '@/components/charts';
import { Badge, Empty, ErrorBox, LoadingBlock, StatCard } from '@/components/ui';
import { v, NOTIF_STATUS, STATUS_LABEL, STATUS_STYLE, fmtDateTime, longDate } from '@/lib/format';

const sum = (c: Record<string, number> = {}) => Object.values(c).reduce((a, b) => a + b, 0);
const pctOf = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const statusSegs = (c: Record<string, number>, keys: string[]) => keys.map((k) => ({ label: STATUS_LABEL[k], value: c[k] ?? 0, color: STATUS_STYLE[k].bg }));
const greet = () => { const h = new Date().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; };
const shortDate = (s: string) => s.slice(8, 10) + '/' + s.slice(5, 7);
const NOTIF_COLOR: Record<string, string> = { PENDING: '#F5A524', PROCESSING: '#2F5FD0', SENT: '#0E7C7B', DELIVERED: '#0A4F55', FAILED: '#C23A32', CANCELLED: '#9AA9AB' };
const STATE_UI: Record<string, { label: string; tone: 'green' | 'red' | 'blue' | 'gray'; dot: string }> = {
  TERSIMPAN: { label: 'Tersimpan', tone: 'green', dot: '#0E7C7B' }, BELUM_DIISI: { label: 'Belum diisi', tone: 'red', dot: '#C23A32' },
  BERLANGSUNG: { label: 'Berlangsung', tone: 'blue', dot: '#2F5FD0' }, BELUM_MULAI: { label: 'Belum mulai', tone: 'gray', dot: '#9AA9AB' },
};

function Hero({ name, date, school, percent, ringLabel, ringNote, chips, actions }: {
  name: string; date?: string; school?: string; percent: number; ringLabel: string; ringNote: string;
  chips: { label: string; value: number; color: string }[]; actions: { href: string; label: string; icon: string; primary?: boolean }[];
}) {
  return (
    <section className="rise relative overflow-hidden rounded-[32px] text-white p-6 sm:p-9 mb-6 shadow-lift" style={{ background: 'linear-gradient(135deg,#0E7C7B 0%,#0A4F55 55%,#06363B 100%)', ...v(0) }}>
      <div className="absolute inset-0 grid-lines opacity-70" aria-hidden="true" />
      <div className="blob absolute -top-28 -right-16 w-80 h-80 rounded-full bg-accent/30 blur-3xl" aria-hidden="true" />
      <div className="blob absolute -bottom-32 left-1/3 w-80 h-80 rounded-full bg-[#14958F]/50 blur-3xl" style={{ ...v(2) }} aria-hidden="true" />
      <div className="relative grid md:grid-cols-[1fr_auto] gap-8 items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-4 text-sm">
            {date && <span className="glass rounded-full px-3 py-1.5 flex items-center gap-2 font-semibold"><Icon name="cal" size={15} />{longDate(date)}</span>}
            {school && <span className="glass rounded-full px-3 py-1.5 flex items-center gap-2 font-semibold"><Icon name="school" size={15} />{school}</span>}
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.05]">{greet()},<br />{name}</h1>
          <p className="mt-3 text-[#CFE6E4] text-lg max-w-md">{ringNote}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {actions.map((a) => (
              <Link key={a.href} href={a.href} className={a.primary ? 'btn-accent' : 'btn glass text-white hover:bg-white/25'}><Icon name={a.icon} size={18} />{a.label}</Link>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-center gap-4">
          <Ring percent={percent} size={188} stroke={16}>
            <span className="font-display text-5xl font-extrabold leading-none"><CountUp value={percent} suffix="%" /></span>
            <span className="text-xs text-[#CFE6E4] mt-1.5 max-w-[110px] leading-tight">{ringLabel}</span>
          </Ring>
          <div className="flex flex-wrap justify-center gap-2 max-w-[260px]">
            {chips.map((c, i) => (
              <span key={c.label} className="float glass rounded-full pl-2 pr-3 py-1 text-xs font-bold flex items-center gap-1.5" style={{ ...v(i) }}>
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: c.color }} />{c.label} <span className="tabular-nums">{c.value}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { me } = useAuth();
  const isPlatform = me?.user.role === 'PLATFORM_ADMIN';
  const { data: d, error, loading, reload } = useApi<any>(isPlatform ? null : '/reports/dashboard');
  const today = useApi<any>(me?.user.role === 'GURU' ? '/schedules/today' : null);
  if (isPlatform) return null;
  const name = me?.user.fullName ?? '';
  const school = me?.school?.name;

  if (loading && !d) return <LoadingBlock />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!d) return null;

  // ================================================================ GURU
  if (d.role === 'GURU') {
    const items: any[] = today.data?.items ?? [];
    const pct = pctOf(d.recordedSessions, d.todaySessions);
    const wali = d.homeroom;
    return (
      <div className="space-y-6">
        <Hero name={name} date={d.date} school={school} percent={d.todaySessions ? pct : 0} ringLabel="jam pelajaran sudah diabsen"
          ringNote={d.todaySessions === 0 ? 'Tidak ada jadwal mengajar hari ini.' : `${d.recordedSessions} dari ${d.todaySessions} jam pelajaran hari ini sudah diabsen.`}
          chips={[{ label: 'Kelas', value: d.classes, color: '#7BE0D6' }, { label: 'Mapel', value: d.subjects, color: '#F5A524' }, { label: 'Jam hari ini', value: d.todaySessions, color: '#fff' }]}
          actions={[{ href: '/jadwal', label: 'Isi absensi', icon: 'check', primary: true }, { href: '/nilai', label: 'Penilaian', icon: 'pencil' }]} />

        <div className="grid xl:grid-cols-5 gap-6">
          <Panel title="Jadwal hari ini" subtitle={today.data?.holiday ? `Libur: ${today.data.holiday}` : 'Ketuk jam pelajaran untuk mengisi absensi'} icon="clock" className="xl:col-span-3">
            {items.length === 0 ? <Empty title="Tidak ada jadwal hari ini" hint="Nikmati harinya, atau siapkan nilai untuk kelas Anda." /> : (
              <ol className="relative space-y-3 before:absolute before:left-[19px] before:top-3 before:bottom-3 before:w-0.5 before:bg-line">
                {items.map((s) => {
                  const ui = STATE_UI[s.state];
                  return (
                    <li key={s.id} className="relative flex items-start gap-4">
                      <span className="relative z-10 mt-3 w-10 h-10 rounded-full bg-surface border-4 flex items-center justify-center shrink-0" style={{ borderColor: ui.dot }}><span className="w-2.5 h-2.5 rounded-full" style={{ background: ui.dot }} /></span>
                      <Link href={`/absensi/${s.id}`} className="flex-1 min-w-0 rounded-2xl border border-line bg-surface p-3.5 flex flex-wrap items-center justify-between gap-3 transition hover:border-brand hover:shadow-soft hover:-translate-y-0.5">
                        <div className="min-w-0"><div className="font-bold truncate">{s.subject.name} · {s.class.name}</div><div className="text-sm text-muted">{s.start}–{s.end}{s.room ? ` · ${s.room}` : ''}</div></div>
                        <div className="flex items-center gap-2"><Badge tone={ui.tone}>{ui.label}</Badge><Icon name="chevron" size={18} /></div>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>

          <div className="xl:col-span-2 space-y-6">
            <Panel title="Progres penilaian" subtitle="Bobot komponen harus tepat 100%" icon="award">
              {d.grading.length === 0 ? <p className="text-muted text-sm">Belum ada penugasan mengajar.</p> : (
                <div className="space-y-4">{d.grading.map((g: any) => (
                  <Link key={g.assignmentId} href={`/nilai/${g.assignmentId}`} className="block group">
                    <Meter percent={g.weightsTotal} color={g.weightsTotal === 100 ? '#0E7C7B' : '#F5A524'} label={`${g.subject} · ${g.className}`} value={`${g.weightsTotal}%`} />
                    <p className="text-xs text-muted mt-1 group-hover:text-brand">{g.components} komponen{g.weightsTotal === 100 ? ', siap dihitung' : ', bobot belum lengkap'}</p>
                  </Link>
                ))}</div>
              )}
            </Panel>
            {wali && (
              <Panel title={`Wali kelas ${wali.className}`} subtitle={`${wali.today.recorded} dari ${wali.today.expected} siswa terisi hari ini`} icon="users"
                action={<Link href="/wali-kelas/absensi-harian" className="btn-accent !min-h-[40px] !px-4 text-sm">Isi</Link>}>
                <Donut size={140} stroke={22} data={statusSegs(wali.today.counts, ['HADIR', 'SAKIT', 'IZIN', 'ALPA'])}
                  center={<><span className="font-display text-2xl font-extrabold"><CountUp value={wali.today.recorded} /></span><span className="text-xs text-muted">terisi</span></>} />
              </Panel>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ================================================================ ADMIN & KEPSEK
  const st = d.studentsToday;
  const recorded = st.recorded;
  const hadir = (st.counts.HADIR ?? 0) + (st.counts.TERLAMBAT ?? 0);
  const hadirPct = pctOf(hadir, recorded);
  const trend: { date: string; percent: number | null }[] = d.trend ?? [];
  const sent = (d.notificationsToday.SENT ?? 0) + (d.notificationsToday.DELIVERED ?? 0);
  const isAdmin = d.role === 'ADMIN';
  const teacherC = d.teachersToday.counts;

  return (
    <div className="space-y-6">
      <Hero name={name} date={d.date} school={school} percent={hadirPct} ringLabel="siswa hadir hari ini"
        ringNote={recorded === 0 ? 'Absensi harian hari ini belum diisi.' : `${hadir} dari ${recorded} siswa tercatat hadir. ${st.notRecorded} siswa belum diabsen.`}
        chips={[{ label: 'Hadir', value: st.counts.HADIR ?? 0, color: '#7BE0D6' }, { label: 'Sakit', value: st.counts.SAKIT ?? 0, color: '#8FB0FF' }, { label: 'Izin', value: st.counts.IZIN ?? 0, color: '#F5A524' }, { label: 'Alpa', value: st.counts.ALPA ?? 0, color: '#FF8B83' }]}
        actions={isAdmin ? [{ href: '/admin/absensi-guru', label: 'Absensi guru', icon: 'check', primary: true }, { href: '/laporan', label: 'Laporan', icon: 'chart' }] : [{ href: '/laporan', label: 'Buka laporan', icon: 'chart', primary: true }, { href: '/admin/notifikasi', label: 'Notifikasi', icon: 'chat' }]} />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5">
        <div className="rise min-w-0" style={{ ...v(1) }}><StatCard label="Kehadiran siswa hari ini" value={hadirPct} suffix="%" tone="green" icon="trend" hint={recorded ? `${recorded} siswa tercatat` : 'Belum ada data'} /></div>
        <div className="rise min-w-0" style={{ ...v(2) }}><StatCard label="Siswa aktif" value={d.counts.students} tone="blue" icon="users" hint={`${d.counts.classes} kelas`} /></div>
        <div className="rise min-w-0" style={{ ...v(3) }}><StatCard label="Guru aktif" value={d.counts.teachers} tone="amber" icon="school" hint={`${d.counts.subjects} mata pelajaran`} /></div>
        <div className="rise min-w-0" style={{ ...v(4) }}><StatCard label="Pesan WhatsApp terkirim hari ini" value={sent} tone={(d.notificationsToday.FAILED ?? 0) > 0 ? 'red' : 'green'} icon="send" hint={(d.notificationsToday.FAILED ?? 0) > 0 ? `${d.notificationsToday.FAILED} gagal, perlu dicek` : 'Tidak ada yang gagal'} /></div>
      </div>

      <div className="grid xl:grid-cols-3 gap-6">
        <Panel title="Tren kehadiran 14 hari" subtitle="Persentase siswa hadir atau terlambat per hari" icon="trend" className="xl:col-span-2">
          <AreaChart points={trend.map((t) => ({ label: shortDate(t.date), value: t.percent }))} />
        </Panel>
        <Panel title="Komposisi hari ini" subtitle="Absensi harian seluruh siswa" icon="pie">
          <Donut data={statusSegs(st.counts, ['HADIR', 'TERLAMBAT', 'SAKIT', 'IZIN', 'ALPA'])} size={150} stroke={24}
            center={<><span className="font-display text-3xl font-extrabold"><CountUp value={recorded} /></span><span className="text-xs text-muted">tercatat</span></>} />
        </Panel>
      </div>

      <div className="grid lg:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
        <Panel title="Kehadiran guru" subtitle={`${d.teachersToday.recorded} tercatat, ${d.teachersToday.notRecorded} belum dicatat`} icon="school">
          <BarChart height={140} data={[{ label: 'Hadir', value: teacherC.HADIR ?? 0, color: STATUS_STYLE.HADIR.bg }, { label: 'Sakit', value: teacherC.SAKIT ?? 0, color: STATUS_STYLE.SAKIT.bg }, { label: 'Izin', value: teacherC.IZIN ?? 0, color: STATUS_STYLE.IZIN.bg }, { label: 'Alpa', value: teacherC.ALPA ?? 0, color: STATUS_STYLE.ALPA.bg }, { label: 'Dinas', value: teacherC.DINAS ?? 0, color: STATUS_STYLE.DINAS.bg }]} />
        </Panel>

        <Panel title="Jam pelajaran hari ini" subtitle={`${d.lessonsToday.recorded} dari ${d.lessonsToday.scheduled} sudah diabsen`} icon="clock">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 min-w-0">
            <div className="self-center sm:self-auto shrink-0">
              <Ring percent={pctOf(d.lessonsToday.recorded, d.lessonsToday.scheduled)} size={110} stroke={12} color="#0E7C7B" track="#E3ECEA">
                <span className="font-display text-2xl font-extrabold"><CountUp value={pctOf(d.lessonsToday.recorded, d.lessonsToday.scheduled)} suffix="%" /></span>
              </Ring>
            </div>
            <div className="w-full min-w-0 flex-1">
              {d.lessonsToday.unfinishedCount === 0 ? <p className="text-sm text-muted text-center sm:text-left">Tidak ada jam yang terlewat.</p> : (
                <><Badge tone="red">{d.lessonsToday.unfinishedCount} jam terlewat</Badge>
                  <ul className="text-sm mt-2 space-y-1.5 max-h-36 sm:max-h-28 overflow-y-auto pr-1">{d.lessonsToday.unfinished.map((u: any, i: number) => <li key={i} className="truncate"><span className="font-semibold">{u.teacher}</span> <span className="text-muted">{u.subject}, {u.className}</span></li>)}</ul></>
              )}
            </div>
          </div>
        </Panel>

        <Panel title="Pesan WhatsApp hari ini" subtitle="Status pengiriman ke orang tua" icon="chat" action={<Link href="/admin/notifikasi" className="text-sm font-bold text-brand hover:underline whitespace-nowrap">Kelola</Link>}>
          {sum(d.notificationsToday) === 0 ? <p className="text-muted text-sm">Belum ada pesan. Pesan dibuat otomatis saat ada siswa alpa.</p> : (
            <div className="space-y-3">{Object.entries(d.notificationsToday).map(([k, v]) => <Meter key={k} percent={pctOf(v as number, sum(d.notificationsToday))} color={NOTIF_COLOR[k] ?? '#0E7C7B'} label={NOTIF_STATUS[k] ?? k} value={v as number} />)}</div>
          )}
        </Panel>
      </div>

      {d.role === 'KEPSEK' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Panel title="Kelas dengan ketidakhadiran tinggi" subtitle={`30 hari terakhir, batas peringatan ${d.alertPercent}%`} icon="alert">
            {d.classesHighAbsence.length === 0 ? <p className="text-muted text-sm">Tidak ada kelas di atas batas. Bagus.</p> : (
              <div className="space-y-4">{d.classesHighAbsence.map((c: any) => <Meter key={c.className} percent={c.percent} color="#C23A32" label={`Kelas ${c.className}`} value={`${c.percent}%`} />)}</div>
            )}
          </Panel>
          <Panel title="Siswa perlu perhatian" subtitle="Paling banyak tidak hadir dalam 30 hari" icon="users">
            {d.studentsHighAbsence.length === 0 ? <p className="text-muted text-sm">Belum ada.</p> : (
              <ul className="divide-y divide-line">{d.studentsHighAbsence.map((s: any) => (
                <li key={s.studentId} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0"><div className="font-semibold truncate">{s.name}</div><div className="text-xs text-muted">Kelas {s.className}</div></div>
                  <div className="flex gap-1.5 shrink-0"><Badge tone="red">Alpa {s.alpa}</Badge><Badge>{s.absent}/{s.total}</Badge></div>
                </li>))}</ul>
            )}
          </Panel>
        </div>
      )}

      {isAdmin && d.activity?.length > 0 && (
        <Panel title="Aktivitas terbaru" subtitle="Catatan audit sekolah Anda" icon="list">
          <ul className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-0.5 before:bg-line">
            {d.activity.map((a: any, i: number) => (
              <li key={i} className="relative flex items-start gap-4">
                <span className="relative z-10 w-8 h-8 rounded-full bg-brand-tint text-brand-dark flex items-center justify-center shrink-0"><Icon name="sparkle" size={14} /></span>
                <div className="flex-1 min-w-0 text-sm"><span className="font-bold">{a.by}</span> <span className="text-muted">{a.action} {a.entity}</span></div>
                <span className="text-xs text-muted shrink-0">{fmtDateTime(a.at)}</span>
              </li>))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
