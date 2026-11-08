'use client';
import { useAuth } from '@/lib/auth';
import { StudentAttendanceReport } from '@/components/reports';
export default function Rekap() {
  const { me } = useAuth();
  if (!me?.homeroom) return <div className="card">Anda bukan wali kelas aktif.</div>;
  return <StudentAttendanceReport lockedClassId={me.homeroom.classId} title={`Rekap kelas ${me.homeroom.className}`} />;
}
