'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Icon } from './icons';

/** Grafik SVG/CSS murni, tanpa paket tambahan. Animasi mati otomatis bila pengguna memilih "kurangi gerak". */

export function useMounted(delay = 80) {
  const [m, setM] = useState(false);
  useEffect(() => { const t = setTimeout(() => setM(true), delay); return () => clearTimeout(t); }, [delay]);
  return m;
}

// ------------------------------------------------------------------ Panel kartu grafik
export function Panel({ title, subtitle, icon, action, className = '', children }: { title: string; subtitle?: string; icon?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`card card-hover min-w-0 overflow-hidden ${className}`}>
      <div className="flex items-start justify-between gap-2 sm:gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {icon && <div className="w-10 h-10 rounded-2xl bg-brand-tint text-brand-dark flex items-center justify-center shrink-0"><Icon name={icon} size={20} /></div>}
          <div className="min-w-0 flex-1"><h2 className="font-display font-extrabold text-base sm:text-lg leading-tight break-words">{title}</h2>{subtitle && <p className="text-xs sm:text-sm text-muted break-words">{subtitle}</p>}</div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

// ------------------------------------------------------------------ Cincin progres
function ProgressArc({ percent, size, stroke, color, className }: {
  percent: number; size: number; stroke: number; color: string; className?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent));
  return (
    <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
      stroke={color} className={className} strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} />
  );
}

export function Ring({ percent, size = 160, stroke = 14, variant = 'hero', children }: {
  percent: number; size?: number; stroke?: number; variant?: 'hero' | 'card'; children?: ReactNode;
}) {
  const card = variant === 'card';
  const r = (size - stroke) / 2;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke}
          stroke={card ? '#E3ECEA' : 'rgba(255,255,255,.18)'} className={card ? 'dark:stroke-line' : undefined} />
        {(!card || percent > 0) && <ProgressArc percent={percent} size={size} stroke={stroke}
          color={card ? '#0E7C7B' : '#F5A524'} className={card ? 'dark:stroke-white' : undefined} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

// ------------------------------------------------------------------ Donat
export interface Seg { label: string; value: number; color: string }
export function Donut({ data, size = 176, stroke = 26, center, darkProgress }: {
  data: Seg[]; size?: number; stroke?: number; center?: ReactNode; darkProgress?: number;
}) {
  const live = data.filter((s) => s.value > 0);
  const total = live.reduce((a, s) => a + s.value, 0);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  const segs = live.map((s) => {
    const len = (s.value / total) * c;
    const seg = { ...s, len: Math.max(0, len - (live.length > 1 ? 3 : 0)), off: acc };
    acc += len;
    return seg;
  });
  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label={data.map((s) => `${s.label} ${s.value}`).join(', ')}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} style={{ stroke: 'rgb(var(--line))' }} />
          {darkProgress !== undefined && darkProgress > 0 && <ProgressArc percent={darkProgress} size={size} stroke={stroke}
            color="white" className="hidden dark:block" />}
          {segs.map((s) => (
            <circle key={s.label} className={darkProgress !== undefined ? 'dark:hidden' : undefined} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke}
              strokeDasharray={`${s.len} ${c}`} strokeDashoffset={-s.off}><title>{`${s.label}: ${s.value}`}</title></circle>
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{center ?? <span className="text-muted text-sm">{total === 0 ? 'Belum ada data' : ''}</span>}</div>
      </div>
      <ul className="grid grid-cols-2 sm:grid-cols-1 gap-x-6 gap-y-2.5 w-full min-w-0">
        {data.map((s) => (
          <li key={s.label} className="flex items-center gap-2.5 text-sm">
            <span className="w-3 h-3 rounded-full shrink-0" style={{ background: s.color }} />
            <span className="text-muted flex-1 truncate">{s.label}</span>
            <span className="font-extrabold tabular-nums">{s.value}</span>
            <span className="text-xs text-muted w-10 text-right tabular-nums">{total ? Math.round((s.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------ Batang
export function BarChart({ data, height = 190 }: { data: { label: string; value: number; color: string }[]; height?: number }) {
  const m = useMounted();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-2 sm:gap-5 w-full min-w-0" style={{ height: height + 44 }} role="img" aria-label={data.map((d) => `${d.label} ${d.value}`).join(', ')}>
      {data.map((d, i) => (
        <div key={d.label} className="flex-1 flex flex-col items-center justify-end h-full min-w-0 group">
          <span className="text-xs sm:text-sm font-extrabold tabular-nums mb-1.5 transition-transform group-hover:-translate-y-0.5">{d.value}</span>
          <div className="w-full rounded-t-xl sm:rounded-t-2xl relative overflow-hidden" style={{
            height: m ? `${Math.max(d.value > 0 ? 6 : 2, (d.value / max) * height)}px` : '2px', background: d.value === 0 ? 'rgb(var(--line))' : `linear-gradient(180deg, ${d.color} 0%, ${d.color}CC 100%)`,
            transition: `height 1s cubic-bezier(.2,.7,.2,1) ${i * 90}ms`,
          }}><span className="absolute inset-x-0 top-0 h-1/2 bg-white/20" /></div>
          <span className="text-[11px] sm:text-xs text-muted mt-2 truncate max-w-full">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Area / garis
export function AreaChart({ points, height = 230, yMax = 100, color = '#0E7C7B', unit = '%' }: { points: { label: string; value: number | null }[]; height?: number; yMax?: number; color?: string; unit?: string }) {
  const m = useMounted(150);
  const [hover, setHover] = useState<number | null>(null);
  const gid = 'ag' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const valid = points.map((p, i) => ({ label: p.label, value: p.value, i })).filter((p): p is { label: string; value: number; i: number } => p.value !== null);
  const svg = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(0);
  const hasData = valid.length >= 2;
  useEffect(() => {
    if (!svg.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(svg.current);
    return () => observer.disconnect();
  }, [hasData]);
  if (!hasData) return <p className="text-muted text-sm py-12 text-center">Data belum cukup untuk membentuk grafik. Isi absensi beberapa hari dulu.</p>;

  // Pada layar kecil, satu unit SVG setara satu piksel agar teks tidak ikut menyusut.
  const compact = width > 0 && width < 520;
  const W = compact ? width : 640, H = compact ? 176 : height;
  const pl = 44, pr = 20, pt = 18, pb = 30;
  const axis = compact ? { fontSize: 12, fontWeight: 600, fill: 'rgb(var(--muted))' } : { fontSize: 11, fill: '#4F6669' };
  const x = (i: number) => pl + (i / Math.max(1, points.length - 1)) * (W - pl - pr);
  const y = (v: number) => pt + (1 - Math.min(v, yMax) / yMax) * (H - pt - pb);
  let d = `M ${x(valid[0].i)} ${y(valid[0].value)}`;
  for (let k = 1; k < valid.length; k++) {
    const a = valid[k - 1], b = valid[k], mx = (x(a.i) + x(b.i)) / 2;
    d += ` C ${mx} ${y(a.value)}, ${mx} ${y(b.value)}, ${x(b.i)} ${y(b.value)}`;
  }
  const last = valid[valid.length - 1], first = valid[0];
  const area = `${d} L ${x(last.i)} ${H - pb} L ${x(first.i)} ${H - pb} Z`;
  const step = Math.ceil(points.length / 7);
  // Sisakan ruang untuk label DD/MM dan selalu tampilkan tanggal awal dan akhir.
  const lastIndex = points.length - 1;
  const spacing = Math.max(1, x(1) - x(0));
  const hitWidth = Math.min(28, spacing);
  const dense = spacing < 16;
  const stride = Math.ceil(42 / spacing);
  const intervals = Math.max(1, Math.floor(lastIndex / stride));
  const dateLabels = compact
    ? Array.from({ length: intervals + 1 }, (_, i) => Math.round(i * lastIndex / intervals))
    : points.map((_, i) => i).filter((i) => i % step === 0 || i === lastIndex);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * yMax);
  const hv = hover !== null ? valid.find((v) => v.i === hover) : null;
  const tooltipX = hv ? Math.min(Math.max(x(hv.i) - 48, 2), W - 98) : 0;
  const tooltipY = hv ? y(hv.value) + (y(hv.value) < 48 ? 12 : -46) : 0;

  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Grafik ${valid.length} titik, terakhir ${last.value}${unit}`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".34" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} style={{ stroke: 'rgb(var(--line))' }} strokeDasharray={t === 0 ? '0' : '4 6'} />
          <text x={pl - 8} y={y(t) + 4} textAnchor="end" {...axis}>{Math.round(t)}{unit}</text>
        </g>
      ))}
      <path d={area} fill={`url(#${gid})`} style={{ opacity: m ? 1 : 0, transition: 'opacity 1.2s ease .5s' }} />
      <path d={d} fill="none" stroke={color} strokeWidth={dense ? 2.5 : 3.5} strokeLinecap="round" strokeLinejoin="round" pathLength={1}
        strokeDasharray="1" strokeDashoffset={m ? 0 : 1} style={{ transition: 'stroke-dashoffset 1.6s cubic-bezier(.3,.7,.2,1)' }} />
      {dateLabels.map((i) => (
        <text key={i} x={x(i)} y={H - 8} textAnchor="middle" {...axis}>{points[i].label}</text>
      ))}
      {valid.map((p) => (
        <g key={p.i} onMouseEnter={() => setHover(p.i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(p.i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${p.label}, ${p.value}${unit}`}>
          <rect x={x(p.i) - hitWidth / 2} y={y(p.value) - 14} width={hitWidth} height="28" fill="transparent" />
          <circle cx={x(p.i)} cy={y(p.value)} r={hover === p.i ? 6 : dense ? 2.8 : 4} fill="#fff" stroke={color} strokeWidth={dense ? 2 : 3} pointerEvents="none" style={{ opacity: m ? 1 : 0, transition: 'opacity .4s ease 1.2s, r .15s' }} />
        </g>
      ))}
      {hv && (
        <g pointerEvents="none" transform={`translate(${tooltipX} ${tooltipY})`}>
          <rect width="96" height="34" rx="10" fill="#06363B" />
          <text x="48" y="14" textAnchor="middle" fontSize={compact ? 12 : 10} fill="#9FCBC8">{hv.label}</text>
          <text x="48" y="27" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">{hv.value}{unit}</text>
        </g>
      )}
    </svg>
  );
}

// ------------------------------------------------------------------ Sparkline
export function Sparkline({ values, color = '#0E7C7B', width = 110, height = 36 }: { values: number[]; color?: string; width?: number; height?: number }) {
  const m = useMounted(300);
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (width - 4) + 2, height - 4 - ((v - min) / span) * (height - 8)] as const);
  const d = pts.map(([px, py], i) => `${i ? 'L' : 'M'} ${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={m ? 0 : 1} style={{ transition: 'stroke-dashoffset 1.2s ease' }} />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3.5" fill={color} />
    </svg>
  );
}

// ------------------------------------------------------------------ Meter horizontal
export function Meter({ percent, color = '#0E7C7B', label, value }: { percent: number; color?: string; label?: string; value?: ReactNode }) {
  const m = useMounted();
  const p = Math.max(0, Math.min(100, percent));
  return (
    <div>
      {(label || value) && <div className="flex justify-between gap-3 text-sm mb-1.5"><span className="font-semibold truncate">{label}</span><span className="font-extrabold tabular-nums shrink-0">{value}</span></div>}
      <div className="h-2.5 rounded-full bg-[#E3ECEA] overflow-hidden" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full" style={{ width: m ? `${p}%` : '0%', background: `linear-gradient(90deg, ${color}, ${color}BB)`, transition: 'width 1.2s cubic-bezier(.2,.7,.2,1)' }} />
      </div>
    </div>
  );
}
