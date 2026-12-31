import React from 'react';
import {
  BookOpen,
  Award,
  CalendarClock,
  Laptop,
  ArrowUpRight,
  Database,
  ExternalLink,
  FolderArchive,
  AlertTriangle,
} from 'lucide-react';
import type { BootstrapPayload, PageId } from '../types';
import { cn, formatDateTime } from '../lib/utils';

interface PortalHomeProps {
  data: BootstrapPayload;
  onNavigate: (page: PageId, courseFilter?: string) => void;
  onOpenSources: () => void;
}

const MODULE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  mku: BookOpen,
  rpl: Award,
  'semester-antara': CalendarClock,
  elma: Laptop,
};

const MODULE_ROUTES: Record<string, PageId> = {
  mku: 'mku-calendar',
  rpl: 'rpl',
  'semester-antara': 'semester-antara',
  elma: 'elma',
};

export function PortalHome({ data, onNavigate, onOpenSources }: PortalHomeProps) {
  const { stats, modules, dataSources, prodiAudit, activityLog } = data;
  const auditGap = prodiAudit.filter(p => p.status !== 'lengkap').length;

  return (
    <div className="space-y-6">
      {/* Compact heading row */}
      <div className="flex flex-col justify-between gap-2 border-b border-[#DDE2E8] pb-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#1B365D]">
            Dashboard LPKP
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Pilih layanan di bawah untuk mengelola data, jadwal, dan dokumen Semester {data.meta.activeSemester}.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => onNavigate('data-center')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            <FolderArchive className="h-3.5 w-3.5" />
            Data Center ({stats.totalDocuments})
          </button>
          <button
            onClick={onOpenSources}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-[#1B365D] hover:bg-slate-50"
          >
            <Database className="h-3.5 w-3.5" />
            Atur URL Spreadsheet
          </button>
        </div>
      </div>

      {/* 4 Main Module Launchers: MKU, RPL, Semester Antara, eLMA */}
      <section>
        <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Modul Layanan
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map(mod => {
            const Icon = MODULE_ICONS[mod.id] || BookOpen;
            const isActive = mod.status === 'active';
            const route = MODULE_ROUTES[mod.id] || 'home';

            return (
              <button
                key={mod.id}
                onClick={() => onNavigate(route)}
                className={cn(
                  'group flex flex-col justify-between rounded-lg border bg-white p-5 text-left transition-colors',
                  isActive
                    ? 'border-[#1B365D]/40 hover:border-[#1B365D] hover:bg-[#FAFBFD]'
                    : 'border-[#DDE2E8] hover:border-slate-400 hover:bg-[#FAFBFD]'
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={cn(
                        'flex h-11 w-11 items-center justify-center rounded-md',
                        isActive
                          ? 'bg-[#1B365D] text-white'
                          : 'bg-slate-100 text-slate-500'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span
                      className={cn(
                        'rounded px-2 py-0.5 text-[11px] font-semibold',
                        isActive
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600'
                      )}
                    >
                      {isActive ? 'Aktif' : 'Tahap berikutnya'}
                    </span>
                  </div>

                  <h2 className="mt-4 text-base font-bold text-[#172233] group-hover:text-[#1B365D]">
                    {mod.shortName || mod.code}
                  </h2>
                  <div className="text-xs font-medium text-slate-500">{mod.name}</div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 line-clamp-3">
                    {mod.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  {isActive ? (
                    <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                      {stats.fullyScheduled}/{stats.totalClasses} kelas terjadwal
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">{mod.phase}</span>
                  )}
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 font-semibold',
                      isActive ? 'text-[#245494]' : 'text-slate-400'
                    )}
                  >
                    Buka <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Numeric Strip (MKU current snapshot) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-[#DDE2E8] bg-white px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500">Total Kelas MKU</div>
          <div className="mt-1 text-2xl font-bold text-[#172233] tabular-nums">{stats.totalClasses}</div>
          <div className="text-[11px] text-slate-500">{stats.byCourse.length} mata kuliah umum</div>
        </div>
        <div className="rounded-lg border border-[#DDE2E8] bg-white px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500">Terjadwal Lengkap</div>
          <div className="mt-1 text-2xl font-bold text-[#172233] tabular-nums">{stats.fullyScheduled}</div>
          <div className="text-[11px] text-slate-500">{stats.completionPct}% komponen terisi</div>
        </div>
        <div className="rounded-lg border border-[#DDE2E8] bg-white px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500">Dosen &amp; Ruang</div>
          <div className="mt-1 text-2xl font-bold text-[#172233] tabular-nums">{stats.totalLecturers}</div>
          <div className="text-[11px] text-slate-500">{stats.totalRooms} ruang tersedia</div>
        </div>
        <button
          onClick={() => onNavigate('automations')}
          className="rounded-lg border border-[#DDE2E8] bg-white px-4 py-3 text-left transition hover:border-slate-400"
        >
          <div className="text-[11px] font-medium text-slate-500">Perlu Tindak Lanjut</div>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-2xl font-bold text-[#172233] tabular-nums">
              {stats.conflictsCount + auditGap}
            </span>
            {stats.conflictsCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 border border-red-200">
                <AlertTriangle className="h-3 w-3" /> {stats.conflictsCount} bentrok
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500">{auditGap} prodi beda surat vs rekap</div>
        </button>
      </section>

      {/* Bottom 2-column operational tables */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Progress MKU Table */}
        <div className="overflow-hidden rounded-lg border border-[#DDE2E8] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h3 className="text-sm font-bold text-[#172233]">Progres Pembagian MKU</h3>
            <button
              onClick={() => onNavigate('mku-calendar')}
              className="text-xs font-semibold text-[#245494] hover:underline"
            >
              Buka Kalender →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-2">Mata Kuliah &amp; Koordinator</th>
                  <th className="px-2 py-2 text-center">Kelas</th>
                  <th className="px-2 py-2 text-center">Dosen</th>
                  <th className="px-2 py-2 text-center">Jadwal</th>
                  <th className="w-24 px-4 py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.byCourse.map(c => (
                  <tr
                    key={c.id}
                    onClick={() => onNavigate('mku-calendar', c.id)}
                    className="cursor-pointer hover:bg-slate-50"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2 font-semibold text-[#172233]">
                        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                        <span>{c.name}</span>
                      </div>
                      <div className="pl-4 text-[11px] text-slate-500">{c.coordinator}</div>
                    </td>
                    <td className="px-2 py-2.5 text-center font-mono tabular-nums text-slate-700">
                      {c.totalClasses}
                    </td>
                    <td className="px-2 py-2.5 text-center font-mono tabular-nums text-slate-700">
                      {c.assignedLecturer}/{c.totalClasses}
                    </td>
                    <td className="px-2 py-2.5 text-center font-mono tabular-nums text-slate-700">
                      {c.assignedSchedule}/{c.totalClasses}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[11px] font-semibold tabular-nums text-slate-700">
                      {c.completionPct || 0}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right column: Google Drive Source + Recent Activity */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-lg border border-[#DDE2E8] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#172233]">Sumber Data Google Drive</h3>
              <button
                onClick={onOpenSources}
                className="text-xs font-semibold text-[#245494] hover:underline"
              >
                Ganti URL
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Spreadsheet Rekap MKU</span>
                  <a
                    href={dataSources.spreadsheetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#245494] hover:underline"
                  >
                    Buka <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                  {dataSources.spreadsheetUrl}
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Folder Permohonan Prodi</span>
                  <a
                    href={dataSources.driveFolderUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#245494] hover:underline"
                  >
                    Buka <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {data.documents.filter(d => d.category === 'permohonan_prodi').length} file PDF terindeks (FEB, FH, FIKS, FKIP, FT)
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Sinkron terakhir: {formatDateTime(dataSources.lastSyncedAt)}</span>
                <span className={dataSources.lastSyncStatus === 'ok' ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                  {dataSources.lastSyncStatus === 'ok' ? 'Terhubung' : 'Perlu cek'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#DDE2E8] bg-white p-4">
            <h3 className="mb-3 text-sm font-bold text-[#172233]">Aktivitas Terakhir</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {activityLog.slice(0, 6).map(log => (
                <div key={log.id} className="py-2 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-[#172233]">{log.target}</span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 line-clamp-1">{log.detail}</div>
                  <div className="text-[10px] text-slate-400">{log.actor} · {log.role}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
