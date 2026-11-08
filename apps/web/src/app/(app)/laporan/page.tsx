'use client';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { GradeRecapReport, StudentAttendanceReport, TeacherAttendanceReport } from '@/components/reports';
import { Tabs } from '@/components/ui';

export default function Laporan() {
  const { me } = useAuth();
  const [tab, setTab] = useState('siswa');
  const tabs = [{ key: 'siswa', label: 'Absensi siswa' }, ...(me?.user.role !== 'GURU' ? [{ key: 'guru', label: 'Absensi guru' }] : []), { key: 'nilai', label: 'Rekap nilai' }];
  return (
    <>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'siswa' && <StudentAttendanceReport />}
      {tab === 'guru' && <TeacherAttendanceReport />}
      {tab === 'nilai' && <GradeRecapReport />}
    </>
  );
}
