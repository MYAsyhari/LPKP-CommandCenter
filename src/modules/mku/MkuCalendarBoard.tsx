import React, { useMemo, useState } from 'react';
import {
  Search,
  GripVertical,
  AlertTriangle,
  X,
  Plus,
  CalendarDays,
  RotateCcw,
} from 'lucide-react';
import type { ActiveUser, BootstrapPayload, MkuClass } from '../../types';
import { DAYS, cn } from '../../lib/utils';
import { addRoom, runAutoSchedule, updateClass } from '../../lib/api';

interface MkuCalendarBoardProps {
  data: BootstrapPayload;
  activeUser: ActiveUser;
  initialCourseFilter?: string;
  onDataUpdate: (payload: BootstrapPayload) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function MkuCalendarBoard({
  data,
  activeUser,
  initialCourseFilter = 'all',
  onDataUpdate,
  onToast,
}: MkuCalendarBoardProps) {
  const defaultCourse =
    activeUser.role === 'Koordinator MKU' && activeUser.scopeCourseId
      ? activeUser.scopeCourseId
      : initialCourseFilter || 'all';

  const [courseFilter, setCourseFilter] = useState<string>(defaultCourse);
  const [activeRoom, setActiveRoom] = useState<string>(data.rooms[0]?.name || 'A301-A302');
  const [sessionView, setSessionView] = useState<'all' | 'pagi' | 'sore'>('all');
  const [queueSearch, setQueueSearch] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCell, setDragOverCell] = useState<string | null>(null);
  const [dragOverQueue, setDragOverQueue] = useState(false);

  // Selected class popover/modal for assigning lecturer / merge group / unscheduling
  const [editingClass, setEditingClass] = useState<MkuClass | null>(null);
  // Quick-assign from empty cell click
  const [slotPicker, setSlotPicker] = useState<{ day: string; timeSlot: string } | null>(null);
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [roomForm, setRoomForm] = useState({ name: '', capacity: 50, campus: 'Kampus 1 Madiun', notes: '' });
  const [autoBusy, setAutoBusy] = useState(false);

  const isReadOnly = activeUser.role === 'Operator Prodi' || activeUser.role === 'Wakil Rektor 1';

  React.useEffect(() => {
    if (activeUser.role === 'Koordinator MKU' && activeUser.scopeCourseId) {
      setCourseFilter(activeUser.scopeCourseId);
    } else if (initialCourseFilter && initialCourseFilter !== 'all') {
      setCourseFilter(initialCourseFilter);
    }
  }, [activeUser.role, activeUser.scopeCourseId, initialCourseFilter]);

  const activeCourseObj = data.mkuCourses.find(c => c.id === courseFilter);
  const activeRoomObj = data.rooms.find(r => r.name === activeRoom);

  const conflictMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const cf of data.conflicts) {
      for (const cid of cf.classIds) {
        const arr = map.get(cid) || [];
        arr.push(cf.message);
        map.set(cid, arr);
      }
    }
    return map;
  }, [data.conflicts]);

  const visibleSlots = useMemo(() => {
    if (sessionView === 'pagi') return data.timeSlots.slice(0, 6);
    if (sessionView === 'sore') return data.timeSlots.slice(6);
    return data.timeSlots;
  }, [data.timeSlots, sessionView]);

  // Left queue: classes missing day OR timeSlot OR room
  const unscheduledQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase();
    return data.mkuClasses.filter(c => {
      if (c.day && c.timeSlot && c.room) return false;
      if (courseFilter !== 'all' && c.courseId !== courseFilter) return false;
      if (q) {
        const hay = `${c.prodi} ${c.faculty} ${c.className} ${c.courseShortName} ${c.courseName} ${c.lecturer} ${c.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.mkuClasses, courseFilter, queueSearch]);

  // Calendar grid items
  const gridMap = useMemo(() => {
    const map = new Map<string, MkuClass[]>();
    for (const c of data.mkuClasses) {
      if (!c.day || !c.timeSlot || !c.room) continue;
      if (activeRoom !== 'all' && c.room !== activeRoom) continue;
      if (courseFilter !== 'all' && c.courseId !== courseFilter) continue;
      const key = `${c.day}__${c.timeSlot}`;
      const list = map.get(key) || [];
      list.push(c);
      map.set(key, list);
    }
    return map;
  }, [data.mkuClasses, activeRoom, courseFilter]);

  const scheduledCountInView = useMemo(() => {
    return data.mkuClasses.filter(
      c => c.day && c.timeSlot && c.room && (activeRoom === 'all' || c.room === activeRoom)
    ).length;
  }, [data.mkuClasses, activeRoom]);

  const sortedLecturersFor = (courseId?: string) => {
    const co = data.mkuCourses.find(c => c.id === courseId);
    const short = co?.shortName;
    return [...data.lecturers].sort((a, b) => {
      const am = short && a.courses.includes(short) ? -1 : 0;
      const bm = short && b.courses.includes(short) ? -1 : 0;
      if (am !== bm) return am - bm;
      return a.name.localeCompare(b.name);
    });
  };

  const assignClassToSlot = async (classId: string, day: string, timeSlot: string, roomOverride?: string) => {
    if (isReadOnly) return;
    const cls = data.mkuClasses.find(c => c.id === classId);
    if (!cls) return;

    const targetRoom =
      roomOverride ||
      (activeRoom !== 'all'
        ? activeRoom
        : cls.campus === 'Kampus Ngawi'
          ? 'D.2 Ngawi'
          : cls.room || data.rooms[0]?.name || 'A301-A302');

    try {
      const res = await updateClass(
        classId,
        { day, timeSlot, room: targetRoom },
        activeUser
      );
      onDataUpdate(res.payload);
      const hasClash = res.payload.conflicts.some(cf => cf.classIds.includes(classId));
      onToast(
        hasClash
          ? `${cls.prodi} ${cls.className} dijadwalkan, tetapi terdeteksi bentrok!`
          : `${cls.prodi} ${cls.className} ditempatkan di ${day} Jam ${timeSlot} (${targetRoom}).`,
        hasClash ? 'error' : 'success'
      );
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menjadwalkan kelas', 'error');
    }
  };

  const unscheduleClass = async (classId: string) => {
    if (isReadOnly) return;
    const cls = data.mkuClasses.find(c => c.id === classId);
    if (!cls) return;
    try {
      const res = await updateClass(classId, { day: '', timeSlot: '', room: '' }, activeUser);
      onDataUpdate(res.payload);
      setEditingClass(null);
      onToast(`${cls.prodi} ${cls.className} dikembalikan ke antrean.`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal melepas jadwal', 'error');
    }
  };

  const handleSaveClassEdit = async (patch: Partial<MkuClass>) => {
    if (!editingClass || isReadOnly) return;
    try {
      const res = await updateClass(editingClass.id, patch, activeUser);
      onDataUpdate(res.payload);
      const updated = res.payload.mkuClasses.find(c => c.id === editingClass.id) || null;
      setEditingClass(updated);
      onToast('Perubahan kelas tersimpan.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan', 'error');
    }
  };

  const handleDropOnCell = async (e: React.DragEvent, day: string, timeSlot: string) => {
    e.preventDefault();
    setDragOverCell(null);
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    if (!id || isReadOnly) return;
    await assignClassToSlot(id, day, timeSlot);
  };

  const handleDropOnQueue = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverQueue(false);
    const id = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    if (!id || isReadOnly) return;
    await unscheduleClass(id);
  };

  const handleAutoSchedule = async () => {
    const label = activeCourseObj ? activeCourseObj.shortName : 'seluruh MKU';
    if (!window.confirm(`Jadwalkan otomatis semua kelas kosong pada ${label} ke slot bebas bentrok di kalender?`)) return;
    setAutoBusy(true);
    try {
      const res = await runAutoSchedule({ courseId: courseFilter, onlyEmpty: true, dryRun: false }, activeUser);
      if (res.payload) onDataUpdate(res.payload);
      onToast(`Berhasil menempatkan ${res.count} kelas ke kalender tanpa bentrok.`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menjadwalkan otomatis', 'error');
    } finally {
      setAutoBusy(false);
    }
  };

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await addRoom(roomForm, activeUser);
      onDataUpdate(res.payload);
      setActiveRoom(roomForm.name);
      setShowAddRoom(false);
      setRoomForm({ name: '', capacity: 50, campus: 'Kampus 1 Madiun', notes: '' });
      onToast(`Ruang ${roomForm.name} ditambahkan.`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah ruang', 'error');
    }
  };

  return (
    <div className="space-y-3">
      {/* Compact Header & MKU Filter */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#DDE2E8] bg-white p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold text-[#172233]">Kalender Pembagian Kelas MKU</h1>
            <p className="text-xs text-slate-500">
              {isReadOnly
                ? `Mode lihat saja (${activeUser.role}). Ganti peran ke Admin LPKP atau Koordinator MKU untuk menggeser jadwal.`
                : 'Tarik (drag) kartu kelas dari panel kiri lalu lepaskan ke kotak Hari & Jam di kalender. Klik kartu untuk memilih dosen atau menggabung kelas.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isReadOnly && (
              <button
                disabled={autoBusy}
                onClick={handleAutoSchedule}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#1B365D] hover:bg-slate-50 disabled:opacity-50"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                {autoBusy ? 'Memproses...' : 'Plot Otomatis Kelas Kosong'}
              </button>
            )}
            {activeUser.role === 'Admin LPKP' && (
              <button
                onClick={() => setShowAddRoom(true)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" /> Ruang
              </button>
            )}
          </div>
        </div>

        {/* Filter Row: Course pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          <button
            onClick={() => setCourseFilter('all')}
            className={cn(
              'rounded px-2.5 py-1 text-xs font-medium transition-colors',
              courseFilter === 'all'
                ? 'bg-[#1B365D] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            )}
          >
            Semua ({data.mkuClasses.length})
          </button>
          {data.stats.byCourse.map(c => (
            <button
              key={c.id}
              onClick={() => setCourseFilter(c.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors',
                courseFilter === c.id
                  ? 'text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              )}
              style={courseFilter === c.id ? { backgroundColor: c.color } : undefined}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: courseFilter === c.id ? '#fff' : c.color }}
              />
              <span>{c.shortName}</span>
            </button>
          ))}
        </div>

        {/* Room selector + Session zoom */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold text-slate-500">Ruang:</span>
            {data.rooms.map(r => {
              const cnt = data.mkuClasses.filter(c => c.room === r.name && c.day && c.timeSlot).length;
              return (
                <button
                  key={r.id}
                  onClick={() => setActiveRoom(r.name)}
                  className={cn(
                    'rounded border px-2.5 py-1 text-xs font-medium transition-colors',
                    activeRoom === r.name
                      ? 'border-[#1B365D] bg-[#EEF3F9] font-semibold text-[#1B365D]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  )}
                >
                  {r.name}
                  <span className="ml-1.5 font-mono text-[10px] text-slate-500 tabular-nums">({cnt})</span>
                </button>
              );
            })}
            <button
              onClick={() => setActiveRoom('all')}
              className={cn(
                'rounded border px-2.5 py-1 text-xs font-medium',
                activeRoom === 'all'
                  ? 'border-[#1B365D] bg-[#EEF3F9] font-semibold text-[#1B365D]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              Semua Ruang
            </button>
          </div>

          <div className="flex items-center gap-1 rounded border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
            {(['all', 'pagi', 'sore'] as const).map(mode => (
              <button
                key={mode}
                onClick={() => setSessionView(mode)}
                className={cn(
                  'rounded px-2.5 py-1 font-medium',
                  sessionView === mode ? 'bg-white text-[#1B365D] shadow-2xs font-semibold' : 'text-slate-600'
                )}
              >
                {mode === 'all' ? 'Jam 1–13' : mode === 'pagi' ? 'Pagi (1–6)' : 'Siang/Sore (7–13)'}
              </button>
            ))}
          </div>
        </div>

        {/* Context info strip */}
        {(activeCourseObj || activeRoomObj) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600 border border-slate-100">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
              {activeCourseObj && (
                <span>
                  Koordinator: <strong className="text-[#172233]">{activeCourseObj.coordinator}</strong> · Hari prioritas: <strong className="text-[#1B365D]">{activeCourseObj.defaultDay}</strong>
                </span>
              )}
              {activeRoomObj && (
                <span>
                  Ruang <strong>{activeRoomObj.name}</strong> (kap. ±{activeRoomObj.capacity} mhs, {activeRoomObj.campus})
                </span>
              )}
            </div>
            <span className="font-mono text-slate-500 tabular-nums">
              {scheduledCountInView} kelas terjadwal di tampilan ini
            </span>
          </div>
        )}
      </div>

      {/* Main Split: Unscheduled Queue (Left) + Weekly Calendar Grid (Right) */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
        {/* Left Queue */}
        <aside
          onDragOver={e => {
            if (isReadOnly) return;
            e.preventDefault();
            setDragOverQueue(true);
          }}
          onDragLeave={() => setDragOverQueue(false)}
          onDrop={handleDropOnQueue}
          className={cn(
            'w-full shrink-0 overflow-hidden rounded-lg border bg-white xl:sticky xl:top-[120px] xl:w-[272px]',
            dragOverQueue ? 'border-dashed border-[#245494] bg-[#EEF3F9]' : 'border-[#DDE2E8]'
          )}
        >
          <div className="border-b border-slate-200 px-3 py-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#172233]">
                Belum Terjadwal
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                {unscheduledQueue.length}
              </span>
            </div>
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={queueSearch}
                onChange={e => setQueueSearch(e.target.value)}
                placeholder="Cari prodi, kelas, dosen..."
                className="w-full rounded border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-[#245494] focus:bg-white"
              />
            </div>
          </div>

          <div className="max-h-[300px] space-y-1.5 overflow-y-auto p-2 xl:max-h-[calc(100vh-280px)]">
            {unscheduledQueue.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Semua kelas pada filter ini sudah terjadwal di kalender.
              </div>
            ) : (
              unscheduledQueue.map(cls => {
                const course = data.mkuCourses.find(c => c.id === cls.courseId);
                return (
                  <div
                    key={cls.id}
                    draggable={!isReadOnly}
                    onDragStart={e => {
                      e.dataTransfer.setData('text/plain', cls.id);
                      e.dataTransfer.effectAllowed = 'move';
                      setDraggingId(cls.id);
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setDragOverCell(null);
                    }}
                    onClick={() => setEditingClass(cls)}
                    className={cn(
                      'flex cursor-pointer items-start gap-1.5 rounded border border-slate-200 bg-white p-2 text-left text-[11px] transition-colors hover:border-slate-400',
                      !isReadOnly && 'cursor-grab active:cursor-grabbing',
                      draggingId === cls.id && 'opacity-40'
                    )}
                    style={{ borderLeftWidth: 3, borderLeftColor: course?.color || '#1B365D' }}
                  >
                    {!isReadOnly && <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-semibold text-[#172233]">
                          {cls.prodi} · {cls.className}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-500">
                          {cls.studentCountRaw}
                        </span>
                      </div>
                      <div className="truncate text-[10px] text-slate-500">
                        {cls.courseShortName} · {cls.campus === 'Kampus Ngawi' ? 'Ngawi' : cls.sessionType === 'Kelas Sore' ? 'Sore' : 'Pagi'}
                      </div>
                      <div className={cn('mt-0.5 truncate text-[10px]', cls.lecturer ? 'text-slate-700 font-medium' : 'text-amber-700')}>
                        {cls.lecturer || 'Belum ada dosen'}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {!isReadOnly && (
            <div className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500">
              Lepas kartu dari kalender ke sini untuk membatalkan jadwal.
            </div>
          )}
        </aside>

        {/* Right Main Calendar Grid */}
        <div className="min-w-0 flex-1 overflow-hidden rounded-lg border border-[#DDE2E8] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] table-fixed border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#DDE2E8] bg-slate-50">
                  <th className="w-[104px] border-r border-slate-200 px-2.5 py-2.5 text-left text-[11px] font-semibold text-slate-500">
                    Jam
                  </th>
                  {DAYS.map(day => {
                    const isPriority = activeCourseObj?.defaultDay === day;
                    return (
                      <th
                        key={day}
                        className={cn(
                          'border-r border-slate-200 px-2 py-2.5 text-left text-xs font-bold last:border-r-0',
                          isPriority ? 'bg-[#EEF3F9] text-[#1B365D]' : 'text-[#172233]'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span>{day}</span>
                          {isPriority && (
                            <span className="rounded bg-[#1B365D] px-1.5 py-0.5 text-[9px] font-medium text-white">
                              Prioritas
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleSlots.map(slot => (
                  <tr key={slot.code} className="align-top">
                    <td className="border-r border-slate-200 bg-slate-50/70 px-2.5 py-2">
                      <div className="font-mono text-xs font-semibold text-[#172233]">
                        Jam {slot.code}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">{slot.label}</div>
                    </td>

                    {DAYS.map(day => {
                      const cellKey = `${day}__${slot.code}`;
                      const items = gridMap.get(cellKey) || [];
                      const isOver = dragOverCell === cellKey;
                      const isPriorityCol = activeCourseObj?.defaultDay === day;

                      return (
                        <td
                          key={day}
                          onDragOver={e => {
                            if (isReadOnly) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverCell !== cellKey) setDragOverCell(cellKey);
                          }}
                          onDragLeave={() => {
                            if (dragOverCell === cellKey) setDragOverCell(null);
                          }}
                          onDrop={e => handleDropOnCell(e, day, slot.code)}
                          onClick={e => {
                            if (isReadOnly) return;
                            if (e.target === e.currentTarget && items.length === 0) {
                              setSlotPicker({ day, timeSlot: slot.code });
                            }
                          }}
                          className={cn(
                            'group min-h-[68px] border-r border-slate-200 p-1 align-top transition-colors last:border-r-0',
                            isPriorityCol && 'bg-[#FAFBFD]',
                            isOver && 'drag-over-cell',
                            !isReadOnly && items.length === 0 && 'cursor-pointer hover:bg-slate-50'
                          )}
                        >
                          <div className="min-h-[54px] space-y-1">
                            {items.map(cls => {
                              const course = data.mkuCourses.find(c => c.id === cls.courseId);
                              const rowClashes = conflictMap.get(cls.id);
                              return (
                                <div
                                  key={cls.id}
                                  draggable={!isReadOnly}
                                  onDragStart={e => {
                                    e.dataTransfer.setData('text/plain', cls.id);
                                    e.dataTransfer.effectAllowed = 'move';
                                    setDraggingId(cls.id);
                                  }}
                                  onDragEnd={() => {
                                    setDraggingId(null);
                                    setDragOverCell(null);
                                  }}
                                  onClick={e => {
                                    e.stopPropagation();
                                    setEditingClass(cls);
                                  }}
                                  className={cn(
                                    'rounded border px-2 py-1.5 text-[10px] leading-tight transition-colors',
                                    !isReadOnly && 'cursor-grab active:cursor-grabbing',
                                    rowClashes
                                      ? 'border-red-400 bg-red-50 text-red-900'
                                      : 'border-slate-200 bg-white text-[#172233] hover:border-slate-400',
                                    draggingId === cls.id && 'opacity-40'
                                  )}
                                  style={{
                                    borderLeftWidth: 3,
                                    borderLeftColor: rowClashes ? '#B42318' : course?.color || '#1B365D',
                                  }}
                                  title={rowClashes ? rowClashes[0] : `${cls.courseName} — ${cls.prodi} ${cls.className}`}
                                >
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="truncate font-bold">{cls.prodi} {cls.className}</span>
                                    {rowClashes && <AlertTriangle className="h-3 w-3 shrink-0 text-red-600" />}
                                  </div>
                                  <div className="truncate text-slate-600">
                                    {cls.courseShortName}
                                    {activeRoom === 'all' ? ` · ${cls.room}` : ''}
                                  </div>
                                  <div className={cn('truncate', cls.lecturer ? 'text-slate-700 font-medium' : 'text-amber-700')}>
                                    {cls.lecturer ? cls.lecturer.split(',')[0] : 'Belum ada dosen'}
                                  </div>
                                  {cls.mergeGroup && (
                                    <div className="mt-0.5 truncate font-mono text-[9px] text-[#245494]">
                                      Gabung: {cls.mergeGroup}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            {!isReadOnly && items.length === 0 && (
                              <button
                                onClick={() => setSlotPicker({ day, timeSlot: slot.code })}
                                className="flex h-[54px] w-full items-center justify-center rounded text-[10px] font-medium text-transparent transition group-hover:text-slate-400 hover:bg-slate-100/70"
                              >
                                + Tempatkan
                              </button>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Edit Class / Assign Lecturer Popover Modal */}
      {editingClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4" onClick={() => setEditingClass(null)}>
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-3.5">
              <div>
                <div className="text-[11px] font-medium text-slate-500">
                  {editingClass.courseName} ({editingClass.courseCode})
                </div>
                <h3 className="text-sm font-bold text-[#172233]">
                  {editingClass.prodi} · Kelas {editingClass.className}
                </h3>
                <div className="text-[11px] text-slate-500">
                  {editingClass.faculty} · Semester {editingClass.semester} · {editingClass.sks} SKS · {editingClass.studentCountRaw} mhs
                </div>
              </div>
              <button onClick={() => setEditingClass(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-xs">
              {conflictMap.get(editingClass.id) && (
                <div className="flex items-start gap-2 rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{conflictMap.get(editingClass.id)?.[0]}</span>
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-slate-700">Dosen Pengampu</label>
                <select
                  disabled={isReadOnly}
                  value={editingClass.lecturer}
                  onChange={e => handleSaveClassEdit({ lecturer: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-2.5 py-2 outline-none focus:border-[#245494]"
                >
                  <option value="">— Belum ditentukan —</option>
                  {sortedLecturersFor(editingClass.courseId).map(l => (
                    <option key={l.id} value={l.name}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Hari</label>
                  <select
                    disabled={isReadOnly}
                    value={editingClass.day}
                    onChange={e => handleSaveClassEdit({ day: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2 py-2 outline-none focus:border-[#245494]"
                  >
                    <option value="">—</option>
                    {DAYS.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Jam</label>
                  <select
                    disabled={isReadOnly}
                    value={editingClass.timeSlot}
                    onChange={e => handleSaveClassEdit({ timeSlot: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2 py-2 outline-none focus:border-[#245494]"
                  >
                    <option value="">—</option>
                    {data.timeSlots.map(t => (
                      <option key={t.code} value={t.code}>{t.code}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Ruang</label>
                  <select
                    disabled={isReadOnly}
                    value={editingClass.room}
                    onChange={e => handleSaveClassEdit({ room: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2 py-2 outline-none focus:border-[#245494]"
                  >
                    <option value="">—</option>
                    {data.rooms.map(r => (
                      <option key={r.id} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Kode Kelas Gabung</label>
                  <input
                    disabled={isReadOnly}
                    value={editingClass.mergeGroup}
                    onBlur={e => handleSaveClassEdit({ mergeGroup: e.target.value })}
                    onChange={e => setEditingClass({ ...editingClass, mergeGroup: e.target.value })}
                    placeholder="cth: GAB-PAI-1"
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-[11px] outline-none focus:border-[#245494]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Catatan</label>
                  <input
                    disabled={isReadOnly}
                    value={editingClass.notes}
                    onBlur={e => handleSaveClassEdit({ notes: e.target.value })}
                    onChange={e => setEditingClass({ ...editingClass, notes: e.target.value })}
                    placeholder="Pagi / Sore / Ngawi"
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 outline-none focus:border-[#245494]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                {!isReadOnly && (editingClass.day || editingClass.timeSlot || editingClass.room) ? (
                  <button
                    onClick={() => unscheduleClass(editingClass.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Lepas dari Kalender
                  </button>
                ) : (
                  <span />
                )}
                <button
                  onClick={() => setEditingClass(null)}
                  className="rounded-md bg-[#1B365D] px-4 py-1.5 font-semibold text-white hover:bg-[#254878]"
                >
                  Selesai
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Slot Picker when clicking empty cell */}
      {slotPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4" onClick={() => setSlotPicker(null)}>
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-[#172233]">
                  Tempatkan Kelas · {slotPicker.day} Jam {slotPicker.timeSlot}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Ruang: {activeRoom === 'all' ? data.rooms[0]?.name : activeRoom}
                </p>
              </div>
              <button onClick={() => setSlotPicker(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto p-2 text-xs">
              {unscheduledQueue.length === 0 ? (
                <div className="py-6 text-center text-slate-400">Tidak ada kelas yang menunggu di antrean.</div>
              ) : (
                unscheduledQueue.slice(0, 40).map(cls => (
                  <button
                    key={cls.id}
                    onClick={async () => {
                      await assignClassToSlot(cls.id, slotPicker.day, slotPicker.timeSlot);
                      setSlotPicker(null);
                    }}
                    className="flex w-full items-center justify-between rounded px-2.5 py-2 text-left hover:bg-[#EEF3F9]"
                  >
                    <div>
                      <div className="font-semibold text-[#172233]">
                        {cls.prodi} · {cls.className}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {cls.courseShortName} · {cls.lecturer || 'Belum ada dosen'}
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#245494]">Pilih</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Room Modal */}
      {showAddRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4">
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h3 className="text-sm font-bold text-[#172233]">Tambah Ruang Kuliah</h3>
              <button onClick={() => setShowAddRoom(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddRoom} className="space-y-3 p-4 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Nama Ruang</label>
                <input
                  required
                  value={roomForm.name}
                  onChange={e => setRoomForm({ ...roomForm, name: e.target.value })}
                  placeholder="cth: B204-B205"
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 outline-none focus:border-[#245494]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Kapasitas</label>
                  <input
                    type="number"
                    value={roomForm.capacity}
                    onChange={e => setRoomForm({ ...roomForm, capacity: Number(e.target.value) })}
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Kampus</label>
                  <select
                    value={roomForm.campus}
                    onChange={e => setRoomForm({ ...roomForm, campus: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-2 py-1.5"
                  >
                    <option value="Kampus 1 Madiun">Kampus 1 Madiun</option>
                    <option value="Kampus 2 Madiun">Kampus 2 Madiun</option>
                    <option value="Kampus Ngawi">Kampus Ngawi</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddRoom(false)} className="rounded-md border border-slate-300 px-3 py-1.5">
                  Batal
                </button>
                <button type="submit" className="rounded-md bg-[#1B365D] px-3 py-1.5 font-semibold text-white">
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
