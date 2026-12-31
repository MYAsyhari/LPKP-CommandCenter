import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Layers,
  X,
  Users,
  Clock,
  MapPin,
  Info,
} from 'lucide-react';
import type { ActiveUser, BootstrapPayload, MkuClass } from '../../types';
import { DAYS, cn } from '../../lib/utils';
import { addClass, bulkAssignClasses, deleteClass, updateClass } from '../../lib/api';

interface MkuClassesPageProps {
  data: BootstrapPayload;
  activeUser: ActiveUser;
  initialCourseFilter?: string;
  onDataUpdate: (payload: BootstrapPayload) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function MkuClassesPage({
  data,
  activeUser,
  initialCourseFilter = 'all',
  onDataUpdate,
  onToast,
}: MkuClassesPageProps) {
  const defaultCourse =
    activeUser.role === 'Koordinator MKU' && activeUser.scopeCourseId
      ? activeUser.scopeCourseId
      : initialCourseFilter;

  const [courseFilter, setCourseFilter] = useState<string>(defaultCourse || 'all');
  const [facultyFilter, setFacultyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Bulk assign state
  const [bulkLecturer, setBulkLecturer] = useState('__KEEP__');
  const [bulkRoom, setBulkRoom] = useState('__KEEP__');
  const [bulkDay, setBulkDay] = useState('__KEEP__');
  const [bulkTime, setBulkTime] = useState('__KEEP__');
  const [bulkMerge, setBulkMerge] = useState('__KEEP__');

  // Add class form
  const [newForm, setNewForm] = useState({
    courseId: courseFilter !== 'all' ? courseFilter : data.mkuCourses[0]?.id || 'pai',
    faculty: 'FKIP',
    prodi: '',
    semester: '2',
    sks: 2,
    className: '2A',
    studentCountRaw: '± 30',
    notes: 'Kelas Pagi',
  });

  // Sync courseFilter when role switches to Koordinator MKU
  React.useEffect(() => {
    if (activeUser.role === 'Koordinator MKU' && activeUser.scopeCourseId) {
      setCourseFilter(activeUser.scopeCourseId);
    } else if (initialCourseFilter && initialCourseFilter !== 'all') {
      setCourseFilter(initialCourseFilter);
    }
  }, [activeUser.role, activeUser.scopeCourseId, initialCourseFilter]);

  const conflictClassSet = useMemo(() => {
    const s = new Map<string, string[]>();
    for (const cf of data.conflicts) {
      for (const cid of cf.classIds) {
        const arr = s.get(cid) || [];
        arr.push(cf.message);
        s.set(cid, arr);
      }
    }
    return s;
  }, [data.conflicts]);

  const activeCourseObj = data.mkuCourses.find(c => c.id === courseFilter);

  const faculties = useMemo(() => {
    return [...new Set(data.mkuClasses.map(c => c.faculty))].sort();
  }, [data.mkuClasses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.mkuClasses.filter(c => {
      if (courseFilter !== 'all' && c.courseId !== courseFilter) return false;
      if (facultyFilter !== 'all' && c.faculty !== facultyFilter) return false;
      if (statusFilter === 'conflict' && !conflictClassSet.has(c.id)) return false;
      if (statusFilter !== 'all' && statusFilter !== 'conflict' && c.status !== statusFilter) return false;
      if (q) {
        const hay = `${c.courseName} ${c.courseCode} ${c.prodi} ${c.faculty} ${c.className} ${c.lecturer} ${c.room} ${c.day} ${c.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.mkuClasses, courseFilter, facultyFilter, statusFilter, search, conflictClassSet]);

  // Prioritize lecturers associated with the selected course
  const sortedLecturers = useMemo(() => {
    const targetShort = activeCourseObj?.shortName;
    return [...data.lecturers].sort((a, b) => {
      const aMatch = targetShort && a.courses.includes(targetShort) ? -1 : 0;
      const bMatch = targetShort && b.courses.includes(targetShort) ? -1 : 0;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.name.localeCompare(b.name);
    });
  }, [data.lecturers, activeCourseObj]);

  const isReadOnly = activeUser.role === 'Operator Prodi' || activeUser.role === 'Wakil Rektor 1';

  const handlePatch = async (cls: MkuClass, patch: Record<string, unknown>) => {
    if (isReadOnly) return;
    setSavingId(cls.id);
    try {
      const res = await updateClass(cls.id, patch, activeUser);
      onDataUpdate(res.payload);
      onToast(`Perubahan ${cls.prodi} (${cls.className}) tersimpan.`, 'success');
    } catch (e: unknown) {
      onToast(e instanceof Error ? e.message : 'Gagal menyimpan perubahan', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleBulkApply = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await bulkAssignClasses(
        {
          ids: selectedIds,
          lecturer: bulkLecturer,
          room: bulkRoom,
          day: bulkDay,
          timeSlot: bulkTime,
          mergeGroup: bulkMerge,
        },
        activeUser
      );
      onDataUpdate(res.payload);
      setSelectedIds([]);
      setBulkLecturer('__KEEP__');
      setBulkRoom('__KEEP__');
      setBulkDay('__KEEP__');
      setBulkTime('__KEEP__');
      setBulkMerge('__KEEP__');
      onToast(`Berhasil memperbarui ${res.updatedCount} kelas sekaligus!`, 'success');
    } catch (e: unknown) {
      onToast(e instanceof Error ? e.message : 'Bulk assign gagal', 'error');
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await addClass(newForm, activeUser);
      onDataUpdate(res.payload);
      setShowAddModal(false);
      setNewForm({ ...newForm, prodi: '', className: '2A' });
      onToast('Kelas MKU baru berhasil ditambahkan.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah kelas', 'error');
    }
  };

  const handleDelete = async (cls: MkuClass) => {
    if (!window.confirm(`Hapus kelas ${cls.courseShortName} — ${cls.prodi} (${cls.className})?`)) return;
    try {
      const res = await deleteClass(cls.id, activeUser);
      onDataUpdate(res.payload);
      onToast('Kelas berhasil dihapus.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus kelas', 'error');
    }
  };

  const allVisibleSelected = filtered.length > 0 && filtered.every(c => selectedIds.includes(c.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds(prev => prev.filter(id => !filtered.some(c => c.id === id)));
    } else {
      const union = new Set([...selectedIds, ...filtered.map(c => c.id)]);
      setSelectedIds([...union]);
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-4">
      {/* Course Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setCourseFilter('all')}
          className={cn(
            'rounded-full px-3 py-1.5 text-xs font-bold transition',
            courseFilter === 'all'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          )}
        >
          Semua MKU ({data.mkuClasses.length})
        </button>
        {data.stats.byCourse.map(c => (
          <button
            key={c.id}
            onClick={() => setCourseFilter(c.id)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition',
              courseFilter === c.id
                ? 'text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
            style={courseFilter === c.id ? { backgroundColor: c.color } : undefined}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: courseFilter === c.id ? '#FFFFFF' : c.color }}
            />
            <span>{c.shortName}</span>
            <span className="font-mono text-[10px] opacity-80 tabular-nums">
              {c.fullyScheduled}/{c.totalClasses}
            </span>
          </button>
        ))}
      </div>

      {/* Selected Coordinator Info Card */}
      {activeCourseObj && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white"
              style={{ backgroundColor: activeCourseObj.color }}
            >
              {activeCourseObj.shortName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold text-navy-900">{activeCourseObj.name}</h2>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                  {activeCourseObj.code}
                </span>
                <span className="rounded bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-600">
                  Hari Prioritas Ruang: {activeCourseObj.defaultDay}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Koordinator MKU: <strong className="text-navy-900">{activeCourseObj.coordinator}</strong>
                {activeCourseObj.notes ? ` · Catatan: ${activeCourseObj.notes}` : ''}
              </p>
            </div>
          </div>
          {!isReadOnly && (
            <button
              onClick={() => {
                setNewForm(f => ({ ...f, courseId: activeCourseObj.id }));
                setShowAddModal(true);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-brand-500"
            >
              <Plus className="h-4 w-4" />
              Tambah Kelas
            </button>
          )}
        </div>
      )}

      {isReadOnly && (
        <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-900">
          <Info className="h-4 w-4 shrink-0 text-blue-600" />
          <span>
            Mode akses <strong>{activeUser.role}</strong> bersifat lihat saja (read-only). Ganti peran ke <strong>Admin LPKP</strong> atau <strong>Koordinator MKU</strong> di pojok kiri bawah untuk mengedit pembagian kelas.
          </span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari prodi, kelas, dosen, ruang, catatan..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-brand-500 focus:bg-white"
          />
        </div>
        <select
          value={facultyFilter}
          onChange={e => setFacultyFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-brand-500"
        >
          <option value="all">Semua Fakultas</option>
          {faculties.map(f => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-brand-500"
        >
          <option value="all">Semua Status</option>
          <option value="Terjadwal">Terjadwal Lengkap</option>
          <option value="Sebagian">Sebagian</option>
          <option value="Menunggu Pembagian">Menunggu Pembagian</option>
          <option value="conflict">Hanya Bentrok ({data.conflicts.length})</option>
        </select>
        {!activeCourseObj && !isReadOnly && (
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-brand-500"
          >
            <Plus className="h-4 w-4" />
            Tambah Kelas
          </button>
        )}
      </div>

      {/* Bulk Assign Toolbar */}
      {selectedIds.length > 0 && !isReadOnly && (
        <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2.5 rounded-2xl border border-brand-500/30 bg-navy-900 px-4 py-3 text-white shadow-lg">
          <div className="mr-1 flex items-center gap-2">
            <Layers className="h-4 w-4 text-gold-400" />
            <span className="text-xs font-bold">{selectedIds.length} kelas dipilih</span>
          </div>
          <select
            value={bulkLecturer}
            onChange={e => setBulkLecturer(e.target.value)}
            className="max-w-[200px] rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white outline-none [&>option]:text-slate-900"
          >
            <option value="__KEEP__">Dosen (Tetap)</option>
            <option value="">Kosongkan Dosen</option>
            {sortedLecturers.map(l => (
              <option key={l.id} value={l.name}>{l.name}</option>
            ))}
          </select>
          <select
            value={bulkDay}
            onChange={e => setBulkDay(e.target.value)}
            className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white outline-none [&>option]:text-slate-900"
          >
            <option value="__KEEP__">Hari (Tetap)</option>
            <option value="">Kosongkan</option>
            {DAYS.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            value={bulkTime}
            onChange={e => setBulkTime(e.target.value)}
            className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white outline-none [&>option]:text-slate-900"
          >
            <option value="__KEEP__">Jam (Tetap)</option>
            <option value="">Kosongkan</option>
            {data.timeSlots.map(t => (
              <option key={t.code} value={t.code}>Jam {t.code} ({t.label})</option>
            ))}
          </select>
          <select
            value={bulkRoom}
            onChange={e => setBulkRoom(e.target.value)}
            className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white outline-none [&>option]:text-slate-900"
          >
            <option value="__KEEP__">Ruang (Tetap)</option>
            <option value="">Kosongkan</option>
            {data.rooms.map(r => (
              <option key={r.id} value={r.name}>{r.name} (±{r.capacity})</option>
            ))}
          </select>
          <input
            value={bulkMerge === '__KEEP__' ? '' : bulkMerge}
            onChange={e => setBulkMerge(e.target.value || '__KEEP__')}
            placeholder="Kode gabung (opsional)"
            className="w-36 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-300 outline-none"
          />
          <button
            onClick={handleBulkApply}
            className="rounded-lg bg-gold-500 px-3.5 py-1.5 text-xs font-extrabold text-navy-950 transition hover:bg-gold-400"
          >
            Terapkan Massal
          </button>
          <button
            onClick={() => setSelectedIds([])}
            className="ml-auto rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
            title="Batalkan pilihan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Editable Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1120px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {!isReadOnly && (
                  <th className="w-9 px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                      className="h-3.5 w-3.5 rounded border-slate-300 accent-brand-600"
                    />
                  </th>
                )}
                <th className="px-3 py-3">MKU &amp; Prodi</th>
                <th className="px-2 py-3 text-center">Kls / Mhs</th>
                <th className="w-60 px-3 py-3">
                  <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Dosen Pengampu</span>
                </th>
                <th className="w-28 px-2 py-3">Hari</th>
                <th className="w-36 px-2 py-3">
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Jam</span>
                </th>
                <th className="w-36 px-2 py-3">
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> Ruang</span>
                </th>
                <th className="w-28 px-3 py-3">Status</th>
                {!isReadOnly && <th className="w-10 px-2 py-3 text-center">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-sm text-slate-400">
                    Tidak ada kelas yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filtered.map(cls => {
                  const rowConflicts = conflictClassSet.get(cls.id);
                  const courseMeta = data.mkuCourses.find(c => c.id === cls.courseId);
                  const isSelected = selectedIds.includes(cls.id);

                  return (
                    <tr
                      key={cls.id}
                      className={cn(
                        'transition-colors hover:bg-slate-50/80',
                        rowConflicts ? 'bg-red-50/60 hover:bg-red-50' : isSelected ? 'bg-brand-50/50' : '',
                        savingId === cls.id && 'opacity-60'
                      )}
                    >
                      {!isReadOnly && (
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleOne(cls.id)}
                            className="h-3.5 w-3.5 rounded border-slate-300 accent-brand-600"
                          />
                        </td>
                      )}
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: courseMeta?.color || '#1D63B8' }}
                          />
                          <span className="font-bold text-navy-900">{cls.prodi}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            {cls.faculty}
                          </span>
                          {cls.campus === 'Kampus Ngawi' && (
                            <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-bold text-purple-700">
                              Ngawi
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 pl-4 text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">{cls.courseName}</span>
                          <span className="font-mono text-[10px]">({cls.courseCode})</span>
                          {cls.notes && <span className="text-slate-400">· {cls.notes}</span>}
                          {cls.mergeGroup && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-indigo-700">
                              Gabung: {cls.mergeGroup}
                            </span>
                          )}
                        </div>
                        {rowConflicts && (
                          <div className="mt-1 flex items-center gap-1 pl-4 text-[11px] font-bold text-red-700">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            <span>{rowConflicts[0]}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center tabular-nums">
                        <div className="font-bold text-navy-900">{cls.className}</div>
                        <div className="text-[11px] text-slate-500">{cls.studentCountRaw} mhs · {cls.sks} SKS</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          disabled={isReadOnly}
                          value={cls.lecturer}
                          onChange={e => handlePatch(cls, { lecturer: e.target.value })}
                          className={cn(
                            'w-full rounded-lg border px-2 py-1.5 text-xs outline-none transition',
                            cls.lecturer
                              ? 'border-slate-200 bg-white font-medium text-slate-800 focus:border-brand-500'
                              : 'border-dashed border-amber-300 bg-amber-50/60 text-amber-800 focus:border-brand-500'
                          )}
                        >
                          <option value="">— Pilih Dosen —</option>
                          {sortedLecturers.map(l => (
                            <option key={l.id} value={l.name}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          disabled={isReadOnly}
                          value={cls.day}
                          onChange={e => handlePatch(cls, { day: e.target.value })}
                          className={cn(
                            'w-full rounded-lg border px-2 py-1.5 text-xs outline-none',
                            cls.day
                              ? 'border-slate-200 bg-white text-slate-800'
                              : 'border-dashed border-slate-300 bg-slate-50 text-slate-500'
                          )}
                        >
                          <option value="">— Hari —</option>
                          {DAYS.map(d => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          disabled={isReadOnly}
                          value={cls.timeSlot}
                          onChange={e => handlePatch(cls, { timeSlot: e.target.value })}
                          className={cn(
                            'w-full rounded-lg border px-2 py-1.5 text-xs outline-none',
                            cls.timeSlot
                              ? 'border-slate-200 bg-white text-slate-800'
                              : 'border-dashed border-slate-300 bg-slate-50 text-slate-500'
                          )}
                        >
                          <option value="">— Jam —</option>
                          {data.timeSlots.map(t => (
                            <option key={t.code} value={t.code}>
                              {t.code} ({t.label})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2.5">
                        <select
                          disabled={isReadOnly}
                          value={cls.room}
                          onChange={e => handlePatch(cls, { room: e.target.value })}
                          className={cn(
                            'w-full rounded-lg border px-2 py-1.5 text-xs outline-none',
                            cls.room
                              ? 'border-slate-200 bg-white font-medium text-slate-800'
                              : 'border-dashed border-slate-300 bg-slate-50 text-slate-500'
                          )}
                        >
                          <option value="">— Ruang —</option>
                          {data.rooms.map(r => (
                            <option key={r.id} value={r.name}>
                              {r.name} (±{r.capacity})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        {rowConflicts ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            <AlertTriangle className="h-3 w-3" /> Bentrok
                          </span>
                        ) : cls.status === 'Terjadwal' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Lengkap
                          </span>
                        ) : cls.status === 'Sebagian' ? (
                          <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Sebagian
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                            Menunggu
                          </span>
                        )}
                      </td>
                      {!isReadOnly && (
                        <td className="px-2 py-2.5 text-center">
                          <button
                            onClick={() => handleDelete(cls)}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                            title="Hapus kelas"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-xs text-slate-500">
          <span>Menampilkan <strong>{filtered.length}</strong> dari <strong>{data.mkuClasses.length}</strong> kelas MKU</span>
          <span>Tip: Centang beberapa kelas untuk <strong>assign massal / kelas gabung</strong>.</span>
        </div>
      </div>

      {/* Add Class Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-navy-900">Tambah Kelas MKU Baru</h3>
              <button onClick={() => setShowAddModal(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddClass} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">Mata Kuliah Universitas</label>
                  <select
                    value={newForm.courseId}
                    onChange={e => setNewForm({ ...newForm, courseId: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  >
                    {data.mkuCourses.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Fakultas</label>
                  <select
                    value={newForm.faculty}
                    onChange={e => setNewForm({ ...newForm, faculty: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  >
                    {['FEB', 'FH', 'FIKS', 'FKIP', 'FT'].map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Program Studi *</label>
                  <input
                    required
                    value={newForm.prodi}
                    onChange={e => setNewForm({ ...newForm, prodi: e.target.value })}
                    placeholder="cth: Pendidikan Ekonomi"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Semester</label>
                  <input
                    value={newForm.semester}
                    onChange={e => setNewForm({ ...newForm, semester: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kelas</label>
                  <input
                    value={newForm.className}
                    onChange={e => setNewForm({ ...newForm, className: e.target.value })}
                    placeholder="2A"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Jumlah Mhs</label>
                  <input
                    value={newForm.studentCountRaw}
                    onChange={e => setNewForm({ ...newForm, studentCountRaw: e.target.value })}
                    placeholder="± 30"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Keterangan</label>
                  <input
                    value={newForm.notes}
                    onChange={e => setNewForm({ ...newForm, notes: e.target.value })}
                    placeholder="Kelas Pagi / Sore / Ngawi"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-navy-900 px-4 py-2 font-bold text-white hover:bg-navy-800"
                >
                  Simpan Kelas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
