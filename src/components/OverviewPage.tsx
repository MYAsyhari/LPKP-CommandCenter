import React from 'react';
import {
  BookOpenCheck,
  Users,
  FolderArchive,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowRight,
  Sparkles,
  FileText,
  Building2,
  GitPullRequestDraft,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { BootstrapPayload, PageId } from '../types';
import { cn, formatDateTime } from '../lib/utils';

interface OverviewPageProps {
  data: BootstrapPayload;
  onNavigate: (page: PageId, courseFilter?: string) => void;
}

export function OverviewPage({ data, onNavigate }: OverviewPageProps) {
  const { stats, sopStages, conflicts, prodiAudit, activityLog } = data;
  const pendingSuratAudit = prodiAudit.filter(p => p.status !== 'lengkap').length;

  const chartCourseData = stats.byCourse.map(c => ({
    name: c.shortName
      .replace('Pend. ', '')
      .replace('Bahasa ', 'Bhs. ')
      .replace('Kewarganegaraan', 'PKn')
      .replace('Kewirausahaan', 'KWU')
      .replace('Literasi Digital', 'LitDig')
      .replace('Non-Agama Islam', 'Non-PAI')
      .replace('Agama Islam', 'PAI'),
    Dosen: c.assignedLecturer || 0,
    Ruang: c.assignedRoom || 0,
    Jadwal: c.assignedSchedule || 0,
    Total: c.totalClasses || 0,
  }));

  const chartFacultyData = stats.byFaculty.map(f => ({
    name: f.faculty,
    Kelas: f.totalClasses,
    Surat: f.docsCount,
  }));

  const progressItems = [
    { label: 'Dosen Pengampu Terisi', value: stats.assignedLecturer, total: stats.totalClasses, color: 'bg-brand-600' },
    { label: 'Ruang Kuliah Terplot', value: stats.assignedRoom, total: stats.totalClasses, color: 'bg-emerald-600' },
    { label: 'Hari & Jam Mengajar Terisi', value: stats.assignedSchedule, total: stats.totalClasses, color: 'bg-amber-500' },
    { label: 'Tahapan SOP 06.SOP.LPKP', value: stats.sopCompleted, total: stats.sopTotal, color: 'bg-navy-900' },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-navy-dots p-6 text-white shadow-sm">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-gold-500/15 blur-2xl" />
        <div className="pointer-events-none absolute bottom-0 right-24 h-32 w-32 rounded-full bg-brand-500/20 blur-xl" />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-500/15 px-3 py-1 text-[11px] font-bold tracking-wide text-gold-400">
              <span>MODUL 01 AKTIF</span>
              <span className="h-1 w-1 rounded-full bg-gold-400" />
              <span>{data.meta.sopCode}</span>
              <span className="h-1 w-1 rounded-full bg-gold-400" />
              <span>{data.meta.activeSemester}</span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Pusat Kendali Kurikulum &amp; Pembelajaran
            </h2>
            <p className="text-sm leading-relaxed text-slate-200">
              Menggantikan pengelolaan manual di Google Drive menjadi satu sistem terpusat untuk akses multi-pengguna,
              koordinasi <strong className="text-white">{stats.byCourse.length} MKU ({stats.totalClasses} kelas)</strong>,
              verifikasi <strong className="text-white">{data.documents.filter(d => d.category === 'permohonan_prodi').length} surat prodi</strong>, dan automasi penjadwalan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => onNavigate('mku-classes')}
              className="inline-flex items-center gap-2 rounded-xl bg-gold-500 px-4 py-2.5 text-sm font-bold text-navy-950 shadow-sm transition hover:bg-gold-400"
            >
              <BookOpenCheck className="h-4 w-4" />
              Kelola Pembagian MKU
            </button>
            <button
              onClick={() => onNavigate('automations')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              <Sparkles className="h-4 w-4" />
              Jalankan Automasi
            </button>
          </div>
        </div>
      </section>

      {/* Alert Banner for Conflicts or Pending Audit */}
      {(conflicts.length > 0 || pendingSuratAudit > 0) && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {conflicts.length > 0 && (
            <button
              onClick={() => onNavigate('automations')}
              className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-left transition hover:bg-red-100"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600 text-white">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-red-900">{conflicts.length} Bentrok Jadwal Terdeteksi</div>
                  <div className="text-xs text-red-700">Bentrok dosen atau ruang pada jam mengajar yang sama</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-red-700" />
            </button>
          )}
          {pendingSuratAudit > 0 && (
            <button
              onClick={() => onNavigate('automations')}
              className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left transition hover:bg-amber-100"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-amber-900">{pendingSuratAudit} Prodi Perlu Audit Surat vs Rekap</div>
                  <div className="text-xs text-amber-800">Ada surat PDF di GDrive yang belum masuk spreadsheet atau sebaliknya</div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-800" />
            </button>
          )}
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Kelas MKU</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <BookOpenCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-navy-900 tabular-nums">{stats.totalClasses}</span>
            <span className="text-xs font-medium text-slate-500">dari {stats.byCourse.length} MKU</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>{stats.completionPct}% progres pengisian lengkap</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Siap Konfirmasi WR1</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-navy-900 tabular-nums">{stats.fullyScheduled}</span>
            <span className="text-xs font-medium text-slate-500">/ {stats.totalClasses} kelas lengkap</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Dosen: <strong className="text-slate-700">{stats.assignedLecturer}</strong> · Ruang: <strong className="text-slate-700">{stats.assignedRoom}</strong> · Jam: <strong className="text-slate-700">{stats.assignedSchedule}</strong>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Bank Dosen &amp; Ruang</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-navy-900 tabular-nums">{stats.totalLecturers}</span>
            <span className="text-xs font-medium text-slate-500">dosen ({stats.activeLecturers} aktif)</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
            <Building2 className="h-3.5 w-3.5" />
            <span>{stats.totalRooms} ruang MKU (Madiun &amp; Ngawi)</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Arsip Data Center</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <FolderArchive className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-navy-900 tabular-nums">{stats.totalDocuments}</span>
            <span className="text-xs font-medium text-slate-500">dokumen terindeks</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {data.documents.filter(d => d.category === 'permohonan_prodi').length} surat permohonan dari 5 fakultas
          </div>
        </div>
      </section>

      {/* Progress & SOP Row */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs xl:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-navy-900">Progres Pengisian per Mata Kuliah Universitas</h3>
              <p className="text-xs text-slate-500">Perbandingan total kelas vs dosen pengampu, ruang, dan jadwal yang sudah terisi</p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartCourseData} margin={{ top: 8, right: 12, left: -18, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="Total" fill="#CBD5E1" radius={[4, 4, 0, 0]} name="Total Kelas" />
                <Bar dataKey="Dosen" fill="#1D63B8" radius={[4, 4, 0, 0]} name="Ada Dosen" />
                <Bar dataKey="Ruang" fill="#059669" radius={[4, 4, 0, 0]} name="Ada Ruang" />
                <Bar dataKey="Jadwal" fill="#F5B800" radius={[4, 4, 0, 0]} name="Ada Hari/Jam" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-navy-900">Kesiapan Semester</h3>
          <p className="text-xs text-slate-500">Target kelengkapan sebelum konfirmasi WR1</p>
          <div className="mt-5 space-y-4">
            {progressItems.map(item => {
              const pct = item.total ? Math.round((item.value / item.total) * 100) : 0;
              return (
                <div key={item.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{item.label}</span>
                    <span className="font-mono font-bold text-navy-900 tabular-nums">
                      {item.value}/{item.total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn('h-full rounded-full transition-all duration-500', item.color)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-900">
                <GitPullRequestDraft className="h-4 w-4 text-brand-600" />
                Tahap SOP Aktif
              </span>
              <button
                onClick={() => onNavigate('mku-sop')}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Lihat 10 Tahap
              </button>
            </div>
            {sopStages
              .filter(s => s.status === 'in_progress')
              .slice(0, 1)
              .map(s => (
                <div key={s.step} className="mt-2">
                  <div className="text-sm font-bold text-slate-800">
                    Tahap {s.step}: {s.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    PIC: {s.owner} · {s.notes}
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* Coordinator Action Queue */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-navy-900">Status 9 Koordinator MKU</h3>
            <p className="text-xs text-slate-500">Klik salah satu mata kuliah untuk langsung membagi dosen, ruang, dan jadwal</p>
          </div>
          <button
            onClick={() => onNavigate('mku-classes')}
            className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline"
          >
            Buka Semua Kelas <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {stats.byCourse.map(course => (
            <button
              key={course.id}
              onClick={() => onNavigate('mku-classes', course.id)}
              className="group flex flex-col rounded-xl border border-slate-200 bg-slate-50/40 p-4 text-left transition hover:border-brand-500/50 hover:bg-white hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: course.color }}
                    />
                    <span className="truncate text-sm font-bold text-navy-900 group-hover:text-brand-600">
                      {course.name}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-500">{course.coordinator}</p>
                </div>
                <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 ring-1 ring-slate-200 tabular-nums">
                  {course.totalClasses} kls
                </span>
              </div>

              <div className="mt-3 flex items-center gap-3 text-[11px] font-medium text-slate-600 tabular-nums">
                <span>Dosen: <strong>{course.assignedLecturer}/{course.totalClasses}</strong></span>
                <span>Ruang: <strong>{course.assignedRoom}/{course.totalClasses}</strong></span>
                <span>Jam: <strong>{course.assignedSchedule}/{course.totalClasses}</strong></span>
              </div>

              <div className="mt-2.5 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${course.completionPct || 0}%`, backgroundColor: course.color }}
                  />
                </div>
                <span className="font-mono text-[11px] font-bold text-slate-700 tabular-nums">
                  {course.completionPct || 0}%
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-slate-400">
                <span>Prioritas hari: {course.defaultDay}</span>
                <span className="text-brand-600 opacity-0 transition group-hover:opacity-100">Atur kelas →</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Bottom Row: Faculty Chart + Activity Log */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-navy-900">Sebaran Kelas &amp; Surat Masuk per Fakultas</h3>
          <p className="text-xs text-slate-500">Data terintegrasi dari 5 folder fakultas Google Drive &amp; spreadsheet MKU</p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartFacultyData} margin={{ top: 8, right: 12, left: -18, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }} />
                <Bar dataKey="Kelas" fill="#162D5A" radius={[6, 6, 0, 0]} name="Kelas MKU" />
                <Bar dataKey="Surat" fill="#F5B800" radius={[6, 6, 0, 0]} name="Surat PDF Masuk" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-navy-900">Log Aktivitas Multi-User</h3>
              <p className="text-xs text-slate-500">Jejak perubahan real-time dari Admin, Koordinator &amp; Operator Prodi</p>
            </div>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
            {activityLog.slice(0, 12).map(log => (
              <div key={log.id} className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-navy-900">{log.target}</span>
                  <span className="shrink-0 font-mono text-[10px] text-slate-400">{formatDateTime(log.timestamp)}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">{log.detail}</p>
                <div className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                  <span className="rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200">{log.role}</span>
                  <span>{log.actor}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
