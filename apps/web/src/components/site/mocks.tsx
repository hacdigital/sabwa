'use client';
import type { ReactNode } from 'react';
import { Icon } from '../icons';
import { SortableTable } from '../sortable-table';
import { AreaChart, Donut, Meter, Ring } from '../charts';
import { STATUS_STYLE } from '@/lib/format';

/** Semua tampilan di sini adalah CONTOH dengan data rekaan, dibuat dari komponen yang sama dengan aplikasi. */

export function MockWindow({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[26px] bg-surface border border-line shadow-lift overflow-hidden ${className}`}>
      <div className="flex items-center gap-2 px-4 h-11 bg-[#EEF5F4] border-b border-line">
        <span className="w-3 h-3 rounded-full bg-[#F2776D]" /><span className="w-3 h-3 rounded-full bg-[#F5C14E]" /><span className="w-3 h-3 rounded-full bg-[#5CC48A]" />
        <span className="ml-3 text-xs font-bold text-muted truncate">{title}</span>
        <span className="ml-auto text-[10px] font-bold text-muted">Contoh data</span>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

export function PhoneFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative mx-auto w-[280px] rounded-[42px] bg-[#0E2427] p-2.5 shadow-lift ${className}`}>
      <div className="absolute top-[17px] left-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-[#030609] ring-1 ring-white/15 z-10" aria-hidden="true" />
      <div className="rounded-[34px] overflow-hidden bg-canvas h-[540px] flex flex-col">{children}</div>
    </div>
  );
}

const TREND = [92, 94, 91, 95, 96, 93, 97, 95, 96, 98, 94, 96, 97, 96];

export function DashboardMock() {
  return (
    <MockWindow title="Dasbor · Kepala sekolah">
      <div className="grid sm:grid-cols-[auto_1fr] gap-4 items-center rounded-2xl p-4 text-white mb-4 relative overflow-hidden" style={{ background: 'linear-gradient(135deg,#0E7C7B,#0A4F55 60%,#06363B)' }}>
        <div className="absolute inset-0 grid-lines opacity-60" aria-hidden="true" />
        <div className="relative"><Ring percent={96} size={104} stroke={11}><span className="font-display text-2xl font-extrabold">96%</span></Ring></div>
        <div className="relative">
          <p className="font-display text-xl font-extrabold">Selamat pagi, Bu Sari</p>
          <p className="text-sm text-[#CFE6E4]">288 dari 300 siswa tercatat hadir hari ini.</p>
          <div className="flex gap-1.5 mt-2.5 flex-wrap">{[['Hadir', '#7BE0D6', 281], ['Sakit', '#8FB0FF', 4], ['Izin', '#F5A524', 3], ['Alpa', '#FF8B83', 2]].map(([l, c, n]) => (
            <span key={l as string} className="glass rounded-full px-2.5 py-1 text-[11px] font-bold flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: c as string }} />{l} {n}</span>))}</div>
        </div>
      </div>
      <div className="grid sm:grid-cols-5 gap-4">
        <div className="sm:col-span-3 rounded-2xl border border-line p-3">
          <p className="font-bold text-sm mb-1">Tren kehadiran 14 hari</p>
          <AreaChart points={TREND.map((v, i) => ({ label: `${i + 1}/11`, value: v }))} height={170} yMax={100} />
        </div>
        <div className="sm:col-span-2 rounded-2xl border border-line p-3">
          <p className="font-bold text-sm mb-3">Komposisi hari ini</p>
          <Donut size={110} stroke={18} data={[{ label: 'Hadir', value: 281, color: '#0E7C7B' }, { label: 'Sakit', value: 4, color: '#2F5FD0' }, { label: 'Izin', value: 3, color: '#F5A524' }, { label: 'Alpa', value: 2, color: '#C23A32' }]} />
        </div>
      </div>
    </MockWindow>
  );
}

const STUDENTS: [string, string][] = [['Aditya Pratama', 'HADIR'], ['Alya Rahmawati', 'HADIR'], ['Bagas Saputra', 'ALPA'], ['Citra Lestari', 'SAKIT'], ['Dimas Nugroho', 'HADIR']];
const OPTS: [string, string][] = [['HADIR', 'Hadir'], ['SAKIT', 'Sakit'], ['IZIN', 'Izin'], ['ALPA', 'Alpa']];

export function AttendanceMock() {
  return (
    <PhoneFrame>
      <div className="px-4 pt-8 pb-3 text-white bg-gradient-to-br from-[#0E7C7B] to-[#0A4F55] dark:from-[#0A5455] dark:to-[#103539]">
        <p className="font-display font-extrabold text-lg">Matematika · 8A</p>
        <p className="text-[11px] text-[#CFE6E4]">Jumat · 09:00–10:30</p>
        <div className="grid grid-cols-5 gap-1 mt-2.5">{[['Hadir', 21], ['Sakit', 1], ['Izin', 1], ['Alpa', 1], ['Belum', 0]].map(([l, n]) => (
          <div key={l as string} className="rounded-lg bg-white/15 py-1 text-center"><div className="text-sm font-extrabold leading-tight">{n}</div><div className="text-[9px] text-[#D6EAE8]">{l}</div></div>))}</div>
      </div>
      <div className="flex-1 overflow-hidden p-3 space-y-2">
        <div className="rounded-xl border-2 border-dashed border-brand bg-brand-soft text-brand-dark text-[12px] font-extrabold py-2 text-center flex items-center justify-center gap-1.5"><Icon name="check" size={14} stroke={2.6} />Tandai semua hadir</div>
        {STUDENTS.map(([n, st]) => (
          <div key={n} className="bg-surface rounded-2xl border border-line p-2.5">
            <div className="flex items-center gap-2 mb-2"><span className="w-7 h-7 rounded-full bg-brand-tint text-brand-dark text-[10px] font-extrabold flex items-center justify-center">{n.split(' ').map((x) => x[0]).slice(0, 2).join('')}</span><span className="text-[12px] font-bold">{n}</span></div>
            <div className="flex gap-1">{OPTS.map(([k, l]) => {
              const on = st === k; const s = STATUS_STYLE[k];
              return <span key={k} className={`flex-1 text-center rounded-lg py-1.5 text-[10px] font-bold ${on ? '' : 'border-[1.5px] border-[var(--field-border)] bg-surface text-[#3E5558]'}`}
                style={on ? { background: s.bg, color: s.fg } : undefined}>{l}</span>;
            })}</div>
          </div>
        ))}
      </div>
      <div className="p-3 bg-surface border-t border-line flex items-center gap-3"><div><div className="text-sm font-extrabold leading-tight">24 / 24</div><div className="text-[10px] text-muted">siswa terisi</div></div><div className="flex-1 rounded-xl text-center text-white text-[13px] font-extrabold py-2.5" style={{ background: 'linear-gradient(135deg,#14958F,#0A5F63)' }}>Simpan absensi</div></div>
    </PhoneFrame>
  );
}

export function WaMock() {
  return (
    <PhoneFrame>
      <div className="px-4 pt-8 pb-3 bg-[#075E54] dark:bg-[#183638] text-white flex items-center gap-3">
        <span className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center"><Icon name="school" size={18} /></span>
        <div><p className="font-bold text-sm leading-tight">SMP Contoh Nusantara</p><p className="text-[10px] text-white/90">Akun bisnis</p></div>
      </div>
      <div className="flex-1 p-3 space-y-2.5 overflow-hidden bg-[#ECE5DD] dark:bg-canvas text-ink">
        <p className="mx-auto w-fit rounded-lg bg-surface dark:bg-line px-2.5 py-1 text-[10px] font-bold">Hari ini</p>
        <div className="rise rounded-2xl rounded-tl-sm bg-surface dark:bg-[#1E3337] p-3 shadow-sm max-w-[92%]" style={{ ['--i' as string]: 1 } as React.CSSProperties}>
          <p className="text-[12px] leading-snug">Yth. Orang tua/wali dari <b>Bagas Saputra</b> (kelas 8A).</p>
          <p className="text-[12px] leading-snug mt-1.5">Hari ini ananda tercatat <b>tidak hadir tanpa keterangan</b>. Mohon konfirmasi kepada wali kelas bila ada kendala.</p>
          <p className="text-[12px] leading-snug mt-1.5">Terima kasih. — SMP Contoh Nusantara</p>
          <p className="text-[10px] text-muted text-right mt-1.5">17.00</p>
        </div>
        <div className="rise ml-auto rounded-2xl rounded-tr-sm bg-[#D9FDD3] dark:bg-[#005C4B] p-3 shadow-sm max-w-[80%]" style={{ ['--i' as string]: 3 } as React.CSSProperties}>
          <p className="text-[12px] leading-snug">Terima kasih, Bu. Bagas sakit demam, suratnya menyusul besok.</p>
          <p className="text-[10px] text-[#405E50] dark:text-[#C1E7DD] mt-1 flex items-center justify-end gap-1">17.12 <span className="text-[#006E94] dark:text-[#70D8FF]"><Icon name="check" size={11} stroke={3} /></span></p>
        </div>
        <p className="mx-auto w-fit rounded-lg bg-accent-soft px-2.5 py-1 text-[10px] font-semibold text-[#6B4600] text-center">Contoh pesan dan balasan orang tua</p>
      </div>
    </PhoneFrame>
  );
}

export function GradeMock() {
  const finalScore = ([, a, b, c]: [string, number, number, number, string]) => a * 0.2 + b * 0.3 + c * 0.5;
  const rows: [string, number, number, number, string][] = [['Aditya Pratama', 85, 80, 88, 'A'], ['Alya Rahmawati', 90, 86, 92, 'A'], ['Bagas Saputra', 70, 65, 72, 'C'], ['Citra Lestari', 78, 82, 80, 'B']];
  return (
    <MockWindow title="Nilai · Matematika · 8A">
      <div className="flex flex-wrap gap-2 mb-3"><span className="rounded-full bg-brand-tint text-brand-dark text-xs font-bold px-3 py-1">Total bobot 100%</span><span className="rounded-full bg-[#FFEBC2] text-[#6B4600] text-xs font-bold px-3 py-1">Nilai akhir otomatis</span></div>
      <SortableTable compact rows={rows} columns={[
        { key: '0', label: 'Nama' },
        { key: '1', label: 'UH 20%' },
        { key: '2', label: 'UTS 30%' },
        { key: '3', label: 'UAS 50%' },
        { key: 'final', label: 'Akhir', value: finalScore },
      ]}>
        {(row) => { const [n, a, b, c, p] = row; const f = finalScore(row).toFixed(1); return (
          <tr key={n} className="border-t border-line"><td className="py-2.5 font-semibold">{n}</td><td>{a}</td><td>{b}</td><td>{c}</td><td><span className="font-extrabold">{f}</span> <span className="ml-1 rounded-md bg-brand-tint text-brand-dark text-[10px] font-extrabold px-1.5 py-0.5">{p}</span></td></tr>); }}
      </SortableTable>
    </MockWindow>
  );
}

export function ReportMock() {
  const rows: [string, number, number, number, number, number][] = [['8A', 412, 12, 9, 4, 96], ['8B', 398, 20, 11, 8, 93], ['9A', 405, 15, 7, 3, 95], ['9B', 380, 28, 14, 12, 89]];
  return (
    <MockWindow title="Rekap absensi siswa · Oktober">
      <div className="flex flex-wrap gap-2 mb-3">{[['download', 'Excel'], ['doc', 'PDF'], ['print', 'Cetak']].map(([ic, l]) => <span key={l} className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#B9CFCC] px-3 py-1.5 text-xs font-bold"><Icon name={ic} size={14} />{l}</span>)}</div>
      <SortableTable compact rows={rows} columns={['Kelas', 'Hadir', 'Sakit', 'Izin', 'Alpa', '% Hadir'].map((label, i) => ({ key: String(i), label }))}>
        {([k, h, s, i, a, p]) => <tr key={k} className="border-t border-line"><td className="py-2.5 font-bold">{k}</td><td>{h}</td><td>{s}</td><td>{i}</td><td>{a}</td><td className="w-32"><Meter percent={p} color={p < 90 ? '#C23A32' : '#0E7C7B'} value={`${p}%`} /></td></tr>}
      </SortableTable>
    </MockWindow>
  );
}

export function QueueMock() {
  const rows: [string, string, string, 'ok' | 'wait' | 'fail'][] = [['Bagas Saputra · 8A', 'Harian', 'Terkirim 17.00', 'ok'], ['Nadia Putri · 8B', 'Harian', 'Menunggu 17.00', 'wait'], ['Rafi Hakim · 9A', 'Mapel', 'Gagal: nomor tidak aktif', 'fail'], ['Salsa Amelia · 9B', 'Ringkasan', 'Terkirim 17.00', 'ok']];
  const tone = { ok: 'bg-brand-tint text-brand-dark', wait: 'bg-[#FFEBC2] text-[#6B4600]', fail: 'bg-[#F9DCDA] text-[#8E2620]' };
  return (
    <MockWindow title="Notifikasi WhatsApp · Antrean">
      <ul className="divide-y divide-line">{rows.map(([n, t, s, k]) => (
        <li key={n} className="py-3 flex items-center justify-between gap-3"><div className="min-w-0"><p className="font-bold text-sm truncate">{n}</p><p className="text-xs text-muted">{t}</p></div>
          <div className="flex items-center gap-2 shrink-0"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${tone[k]}`}>{s}</span>{k === 'fail' && <span className="text-xs font-bold text-brand">Coba lagi</span>}</div></li>))}</ul>
    </MockWindow>
  );
}

export function ScheduleMock() {
  const days = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'];
  const cell = (d: number, r: number) => {
    const map: Record<string, [string, string]> = { '0-0': ['MTK', '#0E7C7B'], '0-1': ['IPA', '#2F5FD0'], '1-0': ['BIN', '#6B4F9E'], '1-2': ['MTK', '#0E7C7B'], '2-1': ['IPS', '#C77F00'], '3-0': ['IPA', '#2F5FD0'], '3-2': ['BIN', '#6B4F9E'], '4-1': ['MTK', '#0E7C7B'] };
    return map[`${d}-${r}`];
  };
  return (
    <MockWindow title="Jadwal · Kelas 8A">
      <div className="grid grid-cols-5 gap-2">{days.map((d) => <div key={d} className="text-center text-xs font-bold text-muted">{d}</div>)}
        {[0, 1, 2].flatMap((r) => days.map((_, d) => { const c = cell(d, r); return c ? <div key={`${d}${r}`} className="rounded-xl py-3 text-center text-[11px] font-extrabold text-white" style={{ background: c[1] }}>{c[0]}</div> : <div key={`${d}${r}`} className="rounded-xl py-3 bg-canvas border border-dashed border-line" />; }))}
      </div>
      <div className="mt-4 flex items-start gap-2.5 rounded-2xl bg-[#FDEDEC] text-[#8E2620] p-3 text-xs font-semibold"><Icon name="alert" size={17} /><span>Jadwal ditolak: Pak Budi sudah mengajar di kelas 9A pada Senin 07:00–07:40.</span></div>
    </MockWindow>
  );
}

export function ImportMock() {
  return (
    <MockWindow title="Impor siswa dari CSV">
      <pre className="rounded-2xl bg-[#0E2427] text-[#CFE6E4] text-[11px] sm:text-xs p-3 overflow-x-auto leading-relaxed">{`nis,nisn,nama,jk,kelas,hp_ortu\n1001,,Andi Saputra,L,8A,081234567890\n1002,,Bunga Lestari,P,8A,081298765432\n1002,,Candra Wijaya,L,8B,0812xx`}</pre>
      <div className="mt-3 rounded-2xl bg-[#FDEDEC] text-[#8E2620] p-3 text-xs"><p className="font-bold mb-1">Impor dibatalkan. Perbaiki:</p><ul className="list-disc pl-4 space-y-0.5"><li>Baris 4: NIS 1002 sudah dipakai di baris 3</li><li>Baris 4: nomor orang tua tidak valid</li></ul></div>
      <p className="mt-3 text-xs text-muted flex items-center gap-1.5"><Icon name="shield" size={14} />Satu baris salah membatalkan semuanya, jadi data tidak setengah masuk.</p>
    </MockWindow>
  );
}

export function SetupMock() {
  const items: [string, boolean][] = [['Profil sekolah dilengkapi', true], ['Tahun ajaran & semester aktif', true], ['Kelas dan mata pelajaran dibuat', true], ['Guru ditambahkan', true], ['Jadwal & penugasan', false], ['Nomor orang tua terverifikasi', false], ['Uji kirim WhatsApp berhasil', false]];
  return (
    <MockWindow title="Pengaturan · Kesiapan sekolah">
      <div className="flex items-center justify-between mb-2"><p className="font-bold">Kesiapan: 4 dari 7</p><span className="text-sm font-extrabold text-brand">57%</span></div>
      <Meter percent={57} />
      <ul className="mt-4 space-y-2.5">{items.map(([t, ok]) => (
        <li key={t} className="flex items-center gap-3 text-sm"><span className={`w-6 h-6 rounded-full flex items-center justify-center ${ok ? 'bg-brand text-white' : 'bg-[#E3ECEA] text-muted'}`}>{ok && <Icon name="check" size={14} stroke={3} />}</span><span className={ok ? '' : 'text-muted'}>{t}</span></li>))}</ul>
    </MockWindow>
  );
}
