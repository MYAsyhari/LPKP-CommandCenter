import React, { useState } from 'react';
import {
  LayoutDashboard,
  FolderArchive,
  Sparkles,
  BookOpenCheck,
  CalendarRange,
  Users,
  GitPullRequestDraft,
  Blocks,
  ChevronDown,
  Download,
  Menu,
  X,
  AlertTriangle,
  GraduationCap,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import type { ActiveUser, BootstrapPayload, PageId, RoleType } from '../types';
import { cn } from '../lib/utils';

interface LayoutProps {
  data: BootstrapPayload;
  page: PageId;
  onNavigate: (p: PageId) => void;
  activeUser: ActiveUser;
  onChangeUser: (u: ActiveUser) => void;
  children: React.ReactNode;
}

const ROLE_PRESETS: Array<{ role: RoleType; label: string; desc: string }> = [
  { role: 'Admin LPKP', label: 'Admin LPKP', desc: 'Akses penuh & automasi' },
  { role: 'Koordinator MKU', label: 'Koordinator MKU', desc: 'Bagi dosen, ruang & jam' },
  { role: 'Operator Prodi', label: 'Operator Prodi', desc: 'Upload surat & lihat jadwal' },
  { role: 'Wakil Rektor 1', label: 'Wakil Rektor 1', desc: 'Monitoring & konfirmasi SOP' },
];

export function Layout({ data, page, onNavigate, activeUser, onChangeUser, children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);

  const navGroups: Array<{
    label: string;
    items: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string | number; badgeTone?: 'red' | 'amber' | 'blue' }>;
  }> = [
    {
      label: 'Platform Inti',
      items: [
        { id: 'overview', label: 'Command Center', icon: LayoutDashboard },
        { id: 'data-center', label: 'Data Center', icon: FolderArchive, badge: data.stats.totalDocuments, badgeTone: 'blue' },
        {
          id: 'automations',
          label: 'Automasi & Audit',
          icon: Sparkles,
          badge: data.stats.conflictsCount > 0 ? data.stats.conflictsCount : undefined,
          badgeTone: 'red',
        },
      ],
    },
    {
      label: 'Modul 1 · MKU (Aktif)',
      items: [
        {
          id: 'mku-classes',
          label: 'Pembagian Kelas',
          icon: BookOpenCheck,
          badge: `${data.stats.fullyScheduled}/${data.stats.totalClasses}`,
          badgeTone: data.stats.fullyScheduled === data.stats.totalClasses ? 'blue' : 'amber',
        },
        { id: 'mku-schedule', label: 'Matriks Ruang & Jadwal', icon: CalendarRange },
        { id: 'mku-lecturers', label: 'Rekap Beban Dosen', icon: Users, badge: data.stats.activeLecturers, badgeTone: 'blue' },
        { id: 'mku-sop', label: 'Alur SOP (10 Tahap)', icon: GitPullRequestDraft, badge: `${data.stats.sopCompleted}/${data.stats.sopTotal}`, badgeTone: 'amber' },
      ],
    },
  ];

  const handleRoleSelect = (role: RoleType) => {
    if (role === 'Koordinator MKU') {
      const first = data.mkuCourses[0];
      onChangeUser({
        name: first?.coordinator || 'Koordinator MKU',
        role,
        scopeCourseId: first?.id,
      });
    } else if (role === 'Operator Prodi') {
      onChangeUser({ name: 'Operator Prodi PGSD', role, scopeProdi: 'PGSD' });
    } else if (role === 'Wakil Rektor 1') {
      onChangeUser({ name: 'Prof. Marheny Lukitasari', role });
    } else {
      onChangeUser({ name: 'Moch Yusuf Asyhari, M.Kom.', role });
    }
    setRoleMenuOpen(false);
  };

  const pageTitles: Record<PageId, { title: string; subtitle: string }> = {
    overview: { title: 'Command Center LPKP', subtitle: `${data.meta.institution} · Semester ${data.meta.activeSemester}` },
    'mku-classes': { title: 'Pembagian Kelas MKU', subtitle: 'Atur dosen pengampu, ruang, dan waktu mengajar lintas 9 Mata Kuliah Universitas' },
    'mku-schedule': { title: 'Matriks Ruang & Jadwal Mingguan', subtitle: 'Visualisasi alokasi ruang Kampus 1 Madiun & Kampus Ngawi (Jam 1–13)' },
    'mku-lecturers': { title: 'Rekapitulasi Beban Dosen MKU', subtitle: 'Perhitungan otomatis SKS, homebase, dan crosscheck bentrok jadwal' },
    'mku-sop': { title: 'Alur SOP Mata Kuliah Universitas', subtitle: `Standar Operasional Prosedur ${data.meta.sopCode} · Berlaku ${data.meta.sopDate}` },
    'data-center': { title: 'Data Center Terpusat', subtitle: 'Pengganti folder Google Drive untuk upload & verifikasi dokumen multi-pengguna' },
    automations: { title: 'Pusat Automasi & Audit', subtitle: 'Penjadwalan otomatis, deteksi bentrok, audit 24 surat prodi & generator draft surat' },
    modules: { title: 'Arsitektur & Peta Modul Bertahap', subtitle: 'Kelola fitur aktif saat ini dan perluasan modul LPKP tahap berikutnya' },
  };

  const plannedModules = data.modules.filter(m => m.status !== 'active');

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy-dots text-white">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-500 text-navy-950 shadow-lg">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-extrabold tracking-tight text-white">LPKP Center</span>
              <span className="rounded bg-gold-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-gold-400">
                UNIPMA
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-300">Command &amp; Data Center</p>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map(group => (
          <div key={group.label}>
            <div className="mb-1.5 px-2.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map(item => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onNavigate(item.id);
                      setSidebarOpen(false);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium transition-all',
                      active
                        ? 'bg-white text-navy-900 shadow-sm font-semibold'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-brand-600' : 'text-slate-300')} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums',
                          item.badgeTone === 'red'
                            ? 'bg-red-500 text-white'
                            : item.badgeTone === 'amber'
                              ? active
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-gold-500/20 text-gold-400'
                              : active
                                ? 'bg-brand-50 text-brand-600'
                                : 'bg-white/10 text-slate-200'
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Planned modules preview */}
        <div>
          <div className="mb-1.5 px-2.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            Modul Bertahap
          </div>
          <div className="space-y-0.5">
            {plannedModules.slice(0, 3).map(mod => (
              <button
                key={mod.id}
                onClick={() => {
                  onNavigate('modules');
                  setSidebarOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[12px] text-slate-400 transition hover:bg-white/5 hover:text-slate-200"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Lock className="h-3.5 w-3.5 shrink-0 opacity-70" />
                  <span className="truncate">{mod.name}</span>
                </span>
                <span className="shrink-0 rounded border border-white/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide">
                  {mod.phase}
                </span>
              </button>
            ))}
            <button
              onClick={() => {
                onNavigate('modules');
                setSidebarOpen(false);
              }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium transition',
                page === 'modules'
                  ? 'bg-white text-navy-900 font-semibold shadow-sm'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              )}
            >
              <Blocks className={cn('h-4 w-4 shrink-0', page === 'modules' ? 'text-brand-600' : 'text-slate-300')} />
              <span>Kelola Modul</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Multi-user role switcher */}
      <div className="relative border-t border-white/10 p-3">
        <button
          onClick={() => setRoleMenuOpen(v => !v)}
          className="flex w-full items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-left transition hover:bg-white/15"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-gold-400" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-gold-400">{activeUser.role}</span>
            </div>
            <div className="truncate text-xs font-semibold text-white">{activeUser.name}</div>
          </div>
          <ChevronDown className={cn('h-4 w-4 shrink-0 text-slate-300 transition', roleMenuOpen && 'rotate-180')} />
        </button>

        {roleMenuOpen && (
          <div className="absolute bottom-[calc(100%-4px)] left-3 right-3 z-50 mb-2 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
            <div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Simulasi Akses Multi-User
            </div>
            {ROLE_PRESETS.map(p => (
              <button
                key={p.role}
                onClick={() => handleRoleSelect(p.role)}
                className={cn(
                  'flex w-full flex-col px-3 py-2 text-left transition hover:bg-brand-50',
                  activeUser.role === p.role && 'bg-brand-50/70'
                )}
              >
                <span className="text-xs font-bold text-navy-900">{p.label}</span>
                <span className="text-[11px] text-slate-500">{p.desc}</span>
              </button>
            ))}
            {activeUser.role === 'Koordinator MKU' && (
              <div className="border-t border-slate-100 p-2">
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">Pilih MKU:</label>
                <select
                  value={activeUser.scopeCourseId || ''}
                  onChange={e => {
                    const co = data.mkuCourses.find(c => c.id === e.target.value);
                    if (co) onChangeUser({ ...activeUser, name: co.coordinator, scopeCourseId: co.id });
                  }}
                  className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs"
                >
                  {data.mkuCourses.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.shortName}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F6FA]">
      {/* Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-50 w-64 max-w-[82vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight text-navy-900 sm:text-lg">
                {pageTitles[page].title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">{pageTitles[page].subtitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {data.stats.conflictsCount > 0 && (
              <button
                onClick={() => onNavigate('automations')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{data.stats.conflictsCount} Bentrok</span>
                <span className="sm:hidden">{data.stats.conflictsCount}</span>
              </button>
            )}
            <a
              href="/api/automations/export-xlsx"
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-navy-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export Excel</span>
            </a>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
