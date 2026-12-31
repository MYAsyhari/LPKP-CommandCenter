import React, { useMemo, useState } from 'react';
import { AlertTriangle, Building2, Plus, X, CalendarRange } from 'lucide-react';
import type { ActiveUser, BootstrapPayload, MkuClass } from '../../types';
import { DAYS, cn } from '../../lib/utils';
import { addRoom } from '../../lib/api';

interface MkuSchedulePageProps {
  data: BootstrapPayload;
  activeUser: ActiveUser;
  onDataUpdate: (payload: BootstrapPayload) => void;
  onNavigateToClasses: (courseId?: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function MkuSchedulePage({
  data,
  activeUser,
  onDataUpdate,
  onNavigateToClasses,
  onToast,
}: MkuSchedulePageProps) {
  const [selectedRoom, setSelectedRoom] = useState<string>(data.rooms[0]?.name || 'A301-A302');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [showAddRoom, setShowAddRoom] = useState(false);
  const [roomForm, setRoomForm] = useState({ name: '', capacity: 50, campus: 'Kampus 1 Madiun', notes: '' });

  const roomObj = data.rooms.find(r => r.name === selectedRoom);

  const scheduledClasses = useMemo(() => {
    return data.mkuClasses.filter(c => {
      if (!c.day || !c.timeSlot) return false;
      if (selectedRoom !== 'all' && c.room !== selectedRoom) return false;
      if (selectedCourse !== 'all' && c.courseId !== selectedCourse) return false;
      return true;
    });
  }, [data.mkuClasses, selectedRoom, selectedCourse]);

  const unscheduledCount = data.mkuClasses.filter(c => !c.day || !c.timeSlot || !c.room).length;

  const gridMap = useMemo(() => {
    const map = new Map<string, MkuClass[]>();
    for (const c of scheduledClasses) {
      const key = `${c.day}__${c.timeSlot}`;
      const list = map.get(key) || [];
      list.push(c);
      map.set(key, list);
    }
    return map;
  }, [scheduledClasses]);

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await addRoom(roomForm, activeUser);
      onDataUpdate(res.payload);
      setSelectedRoom(roomForm.name);
      setShowAddRoom(false);
      setRoomForm({ name: '', capacity: 50, campus: 'Kampus 1 Madiun', notes: '' });
      onToast(`Ruang ${roomForm.name} berhasil ditambahkan.`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah ruang', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Room Selector & Policy Cards */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedRoom('all')}
            className={cn(
              'rounded-xl px-3 py-2 text-xs font-bold transition',
              selectedRoom === 'all'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            )}
          >
            Semua Ruang
          </button>
          {data.rooms.map(r => {
            const count = data.mkuClasses.filter(c => c.room === r.name && c.day && c.timeSlot).length;
            return (
              <button
                key={r.id}
                onClick={() => setSelectedRoom(r.name)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition',
                  selectedRoom === r.name
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                <Building2 className="h-3.5 w-3.5 opacity-80" />
                <span>{r.name}</span>
                <span className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <select
            value={selectedCourse}
            onChange={e => setSelectedCourse(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-brand-500"
          >
            <option value="all">Semua MKU</option>
            {data.mkuCourses.map(c => (
              <option key={c.id} value={c.id}>{c.shortName}</option>
            ))}
          </select>
          {activeUser.role === 'Admin LPKP' && (
            <button
              onClick={() => setShowAddRoom(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-navy-900 px-3 py-2 text-xs font-bold text-white hover:bg-navy-800"
            >
              <Plus className="h-3.5 w-3.5" /> Ruang
            </button>
          )}
        </div>
      </div>

      {/* Room Metadata / Policy Banner */}
      {roomObj && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-500/20 bg-brand-50/70 px-4 py-3 text-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-navy-900">Ruang {roomObj.name}</span>
              <span className="rounded bg-white px-2 py-0.5 font-mono font-bold text-brand-600 ring-1 ring-brand-500/20">
                Kapasitas ±{roomObj.capacity} mhs
              </span>
              <span className="rounded bg-white px-2 py-0.5 font-semibold text-slate-600 ring-1 ring-slate-200">
                {roomObj.campus}
              </span>
            </div>
            <p className="text-slate-600">{roomObj.notes}</p>
          </div>
          {Object.keys(roomObj.policyDays || {}).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(roomObj.policyDays).map(([mk, day]) => (
                <span key={mk} className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-navy-900 ring-1 ring-slate-200">
                  {day}: <strong className="text-brand-600">{mk}</strong>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {scheduledClasses.length === 0 && unscheduledCount > 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
          <CalendarRange className="h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-sm font-bold text-navy-900">Belum Ada Kelas yang Terplot pada Ruang Ini</h3>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Saat ini terdapat <strong>{unscheduledCount} kelas</strong> yang belum memiliki ruang/hari/jam lengkap.
            Gunakan menu <strong>Pembagian Kelas</strong> atau jalankan <strong>Auto-Scheduler</strong> di Pusat Automasi.
          </p>
          <button
            onClick={() => onNavigateToClasses()}
            className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-500"
          >
            Atur Pembagian Kelas
          </button>
        </div>
      )}

      {/* Weekly Matrix Grid */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-navy-900 text-white">
                <th className="w-36 px-3 py-3 text-left font-bold">Slot Jam</th>
                {DAYS.map(day => (
                  <th key={day} className="border-l border-white/10 px-2.5 py-3 text-center font-bold">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.timeSlots.map(slot => (
                <tr key={slot.code} className="align-top">
                  <td className="bg-slate-50 px-3 py-2.5">
                    <div className="font-mono text-xs font-extrabold text-navy-900">Jam {slot.code}</div>
                    <div className="font-mono text-[10px] text-slate-500">{slot.label}</div>
                    <span
                      className={cn(
                        'mt-1 inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase',
                        slot.session === 'Pagi'
                          ? 'bg-emerald-100 text-emerald-700'
                          : slot.session === 'Siang'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-indigo-100 text-indigo-700'
                      )}
                    >
                      {slot.session}
                    </span>
                  </td>
                  {DAYS.map(day => {
                    const items = gridMap.get(`${day}__${slot.code}`) || [];
                    const hasClash = items.length > 1 && new Set(items.map(i => i.mergeGroup || i.id)).size > 1 && selectedRoom !== 'all';

                    return (
                      <td
                        key={day}
                        className={cn(
                          'border-l border-slate-100 p-1.5 transition',
                          hasClash ? 'bg-red-50' : items.length > 0 ? 'bg-slate-50/40' : ''
                        )}
                      >
                        <div className="space-y-1.5">
                          {items.map(cls => {
                            const courseMeta = data.mkuCourses.find(c => c.id === cls.courseId);
                            return (
                              <button
                                key={cls.id}
                                onClick={() => onNavigateToClasses(cls.courseId)}
                                className="block w-full rounded-lg border border-slate-200 bg-white p-2 text-left shadow-2xs transition hover:border-brand-500"
                                style={{ borderLeftWidth: 4, borderLeftColor: courseMeta?.color || '#1D63B8' }}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate text-[11px] font-extrabold text-navy-900">
                                    {cls.courseShortName}
                                  </span>
                                  {selectedRoom === 'all' && cls.room && (
                                    <span className="shrink-0 rounded bg-slate-100 px-1 py-0.5 font-mono text-[9px] font-bold text-slate-600">
                                      {cls.room}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 truncate text-[10px] font-semibold text-slate-600">
                                  {cls.prodi} · {cls.className}
                                </div>
                                <div className="mt-0.5 truncate text-[10px] text-slate-500">
                                  {cls.lecturer || 'Belum ada dosen'}
                                </div>
                              </button>
                            );
                          })}
                          {hasClash && (
                            <div className="flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                              <AlertTriangle className="h-3 w-3" /> Bentrok Ruang!
                            </div>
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

      {/* Add Room Modal */}
      {showAddRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-navy-900">Tambah Ruang Kuliah MKU</h3>
              <button onClick={() => setShowAddRoom(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddRoom} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">Nama Ruang *</label>
                <input
                  required
                  value={roomForm.name}
                  onChange={e => setRoomForm({ ...roomForm, name: e.target.value })}
                  placeholder="cth: B204-B205"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kapasitas Mhs</label>
                  <input
                    type="number"
                    value={roomForm.capacity}
                    onChange={e => setRoomForm({ ...roomForm, capacity: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Lokasi Kampus</label>
                  <select
                    value={roomForm.campus}
                    onChange={e => setRoomForm({ ...roomForm, campus: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  >
                    <option value="Kampus 1 Madiun">Kampus 1 Madiun</option>
                    <option value="Kampus 2 Madiun">Kampus 2 Madiun</option>
                    <option value="Kampus Ngawi">Kampus Ngawi</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Catatan / Aturan</label>
                <input
                  value={roomForm.notes}
                  onChange={e => setRoomForm({ ...roomForm, notes: e.target.value })}
                  placeholder="Opsional"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddRoom(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
                >
                  Batal
                </button>
                <button type="submit" className="rounded-xl bg-navy-900 px-4 py-2 font-bold text-white">
                  Simpan Ruang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
