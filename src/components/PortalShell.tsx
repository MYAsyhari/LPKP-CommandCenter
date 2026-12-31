import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronDown,
  Database,
  Download,
  ExternalLink,
  CalendarDays,
  Table2,
  Users,
  ClipboardCheck,
  FolderOpen,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import type { ActiveUser, BootstrapPayload, PageId, RoleType } from '../types';
import { cn } from '../lib/utils';

interface PortalShellProps {
  data: BootstrapPayload;
  page: PageId;
  onNavigate: (p: PageId) => void;
  activeUser: ActiveUser;
  onChangeUser: (u: ActiveUser) => void;
  onOpenSources: () => void;
  children: React.ReactNode;
}

const ROLE_OPTIONS: RoleType[] = ['Admin LPKP', 'Koordinator MKU', 'Operator Prodi', 'Wakil Rektor 1'];

const MKU_TABS: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'mku-calendar', label: 'Kalender Pembagian', icon: CalendarDays },
  { id: 'mku-classes', label: 'Daftar Kelas', icon: Table2 },
  { id: 'mku-lecturers', label: 'Rekap Dosen', icon: Users },
  { id: 'automations', label: 'Audit & Otomasi', icon: ClipboardCheck },
  { id: 'data-center', label: 'Dokumen Prodi', icon: FolderOpen },
  { id: 'mku-sop', label: 'SOP MKU', icon: FileText },
];

export function PortalShell({
  data,
  page,
  onNavigate,
  activeUser,
  onChangeUser,
  onOpenSources,
  children,
}: PortalShellProps) {
  const [roleOpen, setRoleOpen] = useState(false);

  const isMkuSection = ['mku-calendar', 'mku-classes', 'mku-lecturers', 'automations', 'data-center', 'mku-sop'].includes(page);

  const sectionLabel: Record<PageId, string> = {
    home: 'Beranda',
    'mku-calendar': 'MKU',
    'mku-classes': 'MKU',
    'mku-lecturers': 'MKU',
    'mku-sop': 'MKU',
    automations: 'MKU',
    'data-center': 'Data Center',
    rpl: 'RPL',
    'semester-antara': 'Semester Antara',
    elma: 'eLMA',
  };

  const handleRoleSwitch = (role: RoleType) => {
    if (role === 'Koordinator MKU') {
      const first = data.mkuCourses[0];
      onChangeUser({ name: first?.coordinator || 'Koordinator MKU', role, scopeCourseId: first?.id });
    } else if (role === 'Operator Prodi') {
      onChangeUser({ name: 'Operator Prodi PGSD', role, scopeProdi: 'PGSD' });
    } else if (role === 'Wakil Rektor 1') {
      onChangeUser({ name: 'Prof. Marheny Lukitasari', role });
    } else {
      onChangeUser({ name: 'Moch Yusuf Asyhari, M.Kom.', role });
    }
    setRoleOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F6F8] text-[#172233]">
      {/* Solid thin institutional navy bar at top */}
      <div className="no-print h-1 w-full bg-[#1B365D]" />

      {/* Header */}
      <header className="no-print sticky top-0 z-30 border-b border-[#DDE2E8] bg-white">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => onNavigate('home')}
              className="flex shrink-0 items-center gap-2.5 text-left"
              title="Kembali ke Dashboard LPKP"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#1B365D] text-xs font-bold tracking-tight text-white">
                LP
              </div>
              <div className="leading-tight">
                <div className="text-[13px] font-bold text-[#1B365D]">LPKP UNIPMA</div>
                <div className="hidden text-[11px] text-slate-500 sm:block">Command &amp; Data Center</div>
              </div>
            </button>

            {page !== 'home' && (
              <>
                <span className="text-slate-300">/</span>
                <button
                  onClick={() => onNavigate('home')}
                  className="hidden items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 sm:inline-flex"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Dashboard
                </button>
                <span className="truncate text-xs font-semibold text-[#172233]">{sectionLabel[page]}</span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-600 md:inline">
              {data.meta.activeSemester}
            </span>

            <button
              onClick={onOpenSources}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Kelola URL Spreadsheet & Google Drive"
            >
              <Database className="h-3.5 w-3.5 text-[#1B365D]" />
              <span className="hidden sm:inline">Sumber GDrive</span>
            </button>

            <a
              href="/api/automations/export-xlsx"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Unduh Rekap Excel (.xlsx)"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Excel</span>
            </a>

            {/* Role selector */}
            <div className="relative">
              <button
                onClick={() => setRoleOpen(v => !v)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1B365D] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#254878]"
              >
                <span className="max-w-[110px] truncate sm:max-w-[150px]">{activeUser.role}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-80" />
              </button>

              {roleOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setRoleOpen(false)} />
                  <div className="absolute right-0 z-50 mt-1.5 w-60 rounded-md border border-slate-200 bg-white py-1 shadow-lg">
                    <div className="border-b border-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-500">
                      Ganti peran akses:
                    </div>
                    {ROLE_OPTIONS.map(r => (
                      <button
                        key={r}
                        onClick={() => handleRoleSwitch(r)}
                        className={cn(
                          'flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50',
                          activeUser.role === r ? 'bg-[#EEF3F9] font-semibold text-[#1B365D]' : 'text-slate-700'
                        )}
                      >
                        <span>{r}</span>
                        {activeUser.role === r && <span className="text-[10px]">Aktif</span>}
                      </button>
                    ))}
                    {activeUser.role === 'Koordinator MKU' && (
                      <div className="border-t border-slate-100 px-3 py-2">
                        <label className="mb-1 block text-[10px] font-medium text-slate-500">
                          Mata kuliah koordinasi:
                        </label>
                        <select
                          value={activeUser.scopeCourseId || ''}
                          onChange={e => {
                            const co = data.mkuCourses.find(c => c.id === e.target.value);
                            if (co) onChangeUser({ ...activeUser, name: co.coordinator, scopeCourseId: co.id });
                          }}
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          {data.mkuCourses.map(c => (
                            <option key={c.id} value={c.id}>
                              {c.shortName}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-500">
                      Pengguna: <strong className="text-slate-700">{activeUser.name}</strong>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Sub-navigation bar when inside MKU Workspace */}
        {isMkuSection && (
          <div className="border-t border-slate-200 bg-[#FAFBFD]">
            <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 overflow-x-auto px-4 sm:px-6">
              <div className="flex items-center gap-0.5">
                {MKU_TABS.map(tab => {
                  const Icon = tab.icon;
                  const active = page === tab.id;
                  const showConflictDot = tab.id === 'automations' && data.stats.conflictsCount > 0;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => onNavigate(tab.id)}
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors',
                        active
                          ? 'border-[#1B365D] text-[#1B365D] font-semibold'
                          : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-[#172233]'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                      {showConflictDot && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-red-700">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          {data.stats.conflictsCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <a
                href={data.dataSources.spreadsheetUrl}
                target="_blank"
                rel="noreferrer"
                className="hidden shrink-0 items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#1B365D] lg:inline-flex"
              >
                Spreadsheet GDrive <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}
      </header>

      {/* Main Container */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">{children}</main>

      {/* Minimal Institutional Footer */}
      <footer className="no-print border-t border-[#DDE2E8] bg-white py-3">
        <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-1 px-4 text-[11px] text-slate-500 sm:flex-row sm:px-6">
          <span>Lembaga Pengembangan Kurikulum dan Pembelajaran · Universitas PGRI Madiun</span>
          <span className="font-mono">Ref: {data.meta.sopCode} ({data.meta.sopDate})</span>
        </div>
      </footer>
    </div>
  );
}
