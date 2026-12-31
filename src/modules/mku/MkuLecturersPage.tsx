import React, { useMemo, useState } from 'react';
import { Search, UserPlus, CheckCircle2, AlertTriangle, X, Download } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import type { ActiveUser, BootstrapPayload } from '../../types';
import { addLecturer } from '../../lib/api';

interface MkuLecturersPageProps {
  data: BootstrapPayload;
  activeUser: ActiveUser;
  onDataUpdate: (payload: BootstrapPayload) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function MkuLecturersPage({ data, activeUser, onDataUpdate, onToast }: MkuLecturersPageProps) {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'active' | 'idle' | 'conflict'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', homebase: '', courses: [] as string[] });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.lecturerSummary.filter(l => {
      if (filterMode === 'active' && l.totalClasses === 0) return false;
      if (filterMode === 'idle' && l.totalClasses > 0) return false;
      if (filterMode === 'conflict' && l.conflicts === 0) return false;
      if (q) {
        const hay = `${l.name} ${l.homebase} ${l.courses.join(' ')} ${l.preferredCourses.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.lecturerSummary, search, filterMode]);

  const topLecturersChart = useMemo(() => {
    return data.lecturerSummary
      .filter(l => l.totalSks > 0)
      .slice(0, 10)
      .map(l => ({
        name: l.name.split(',')[0].replace(/^Dr\.\s*|^Drs\.\s*/, '').slice(0, 18),
        SKS: l.totalSks,
        Kelas: l.totalClasses,
      }));
  }, [data.lecturerSummary]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await addLecturer(form, activeUser);
      onDataUpdate(res.payload);
      setShowAdd(false);
      setForm({ name: '', homebase: '', courses: [] });
      onToast('Dosen baru ditambahkan ke bank data MKU.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah dosen', 'error');
    }
  };

  const toggleCourseTag = (shortName: string) => {
    setForm(f => ({
      ...f,
      courses: f.courses.includes(shortName)
        ? f.courses.filter(c => c !== shortName)
        : [...f.courses, shortName],
    }));
  };

  return (
    <div className="space-y-5">
      {/* Info Banner replacing empty Rekapitulasi sheet */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-sm font-extrabold text-emerald-950">Rekapitulasi Otomatis (Menggantikan Sheet “Rekapitulasi”)</h3>
          <p className="text-xs text-emerald-800">
            Jumlah SKS, mata kuliah yang diampu, dan crosscheck bentrok jadwal dihitung otomatis setiap kali Koordinator MKU mengubah pembagian kelas.
          </p>
        </div>
        <a
          href="/api/automations/export-xlsx"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
        >
          <Download className="h-3.5 w-3.5" /> Unduh Rekap Excel
        </a>
      </div>

      {/* Top Chart */}
      {topLecturersChart.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h3 className="text-base font-bold text-navy-900">Beban Mengajar Tertinggi (Top 10 Dosen MKU)</h3>
          <p className="text-xs text-slate-500">Distribusi total SKS lintas seluruh Mata Kuliah Universitas</p>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topLecturersChart} margin={{ top: 8, right: 12, left: -18, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" angle={-18} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }} />
                <Bar dataKey="SKS" fill="#1D63B8" radius={[6, 6, 0, 0]} name="Total SKS" />
                <Bar dataKey="Kelas" fill="#F5B800" radius={[6, 6, 0, 0]} name="Jumlah Kelas" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari nama dosen, homebase, atau MKU..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-brand-500 focus:bg-white"
          />
        </div>
        <select
          value={filterMode}
          onChange={e => setFilterMode(e.target.value as 'all' | 'active' | 'idle' | 'conflict')}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none"
        >
          <option value="all">Semua Dosen ({data.lecturerSummary.length})</option>
          <option value="active">Sudah Mengampu ({data.stats.activeLecturers})</option>
          <option value="idle">Belum Dapat Kelas ({data.stats.totalLecturers - data.stats.activeLecturers})</option>
          <option value="conflict">Ada Bentrok</option>
        </select>
        {activeUser.role !== 'Operator Prodi' && activeUser.role !== 'Wakil Rektor 1' && (
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-navy-800"
          >
            <UserPlus className="h-4 w-4" /> Tambah Dosen
          </button>
        )}
      </div>

      {/* Table matching official Rekapitulasi columns */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Nama Dosen</th>
                <th className="px-3 py-3">Homebase</th>
                <th className="px-3 py-3 text-center">Kelas</th>
                <th className="px-3 py-3 text-center">Jumlah SKS</th>
                <th className="px-3 py-3">MKU yang Diampu</th>
                <th className="px-3 py-3">Crosscheck Jadwal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(l => (
                <tr key={l.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-bold text-navy-900">{l.name}</td>
                  <td className="px-3 py-3 text-slate-600">{l.homebase || '-'}</td>
                  <td className="px-3 py-3 text-center font-mono font-semibold text-slate-700 tabular-nums">
                    {l.totalClasses}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className="inline-block rounded-lg bg-brand-50 px-2.5 py-0.5 font-mono text-xs font-extrabold text-brand-600 tabular-nums">
                      {l.totalSks} SKS
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {l.courses.length > 0 ? (
                        l.courses.map(c => (
                          <span key={c} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {c}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Bidang: {l.preferredCourses.join(', ') || '-'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    {l.conflicts > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> {l.conflicts} Bentrok
                      </span>
                    ) : l.totalClasses > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Aman
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Belum dijadwalkan</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Lecturer Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-navy-900">Tambah Dosen Pengampu MKU</h3>
              <button onClick={() => setShowAdd(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">Nama Lengkap &amp; Gelar *</label>
                <input
                  required
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="cth: Dr. Budi Santoso, M.Pd."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Homebase Program Studi</label>
                <input
                  value={form.homebase}
                  onChange={e => setForm({ ...form, homebase: e.target.value })}
                  placeholder="cth: S1 PGSD"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-bold text-slate-700">MKU yang Diampu</label>
                <div className="flex flex-wrap gap-1.5">
                  {data.mkuCourses.map(c => {
                    const active = form.courses.includes(c.shortName);
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => toggleCourseTag(c.shortName)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {c.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
                >
                  Batal
                </button>
                <button type="submit" className="rounded-xl bg-navy-900 px-4 py-2 font-bold text-white">
                  Simpan Dosen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
