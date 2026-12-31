import React, { useState } from 'react';
import { Blocks, CheckCircle2, Clock, Plus, X, ArrowRight, Code2 } from 'lucide-react';
import type { ActiveUser, BootstrapPayload, PageId } from '../types';
import { cn } from '../lib/utils';
import { addModuleSlot, updateModuleStatus } from '../lib/api';

interface ModulesPageProps {
  data: BootstrapPayload;
  activeUser: ActiveUser;
  onDataUpdate: (payload: BootstrapPayload) => void;
  onNavigate: (page: PageId) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function ModulesPage({ data, activeUser, onDataUpdate, onNavigate, onToast }: ModulesPageProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', phase: `Tahap ${data.modules.length + 1}`, description: '', owner: 'LPKP UNIPMA', features: '' });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await addModuleSlot(form, activeUser);
      onDataUpdate(res.payload);
      setShowAdd(false);
      setForm({ name: '', phase: `Tahap ${data.modules.length + 2}`, description: '', owner: 'LPKP UNIPMA', features: '' });
      onToast('Slot modul baru ditambahkan ke Peta Modul LPKP.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menambah modul', 'error');
    }
  };

  const handleStatus = async (id: string, status: 'active' | 'beta' | 'planned') => {
    try {
      const res = await updateModuleStatus(id, status, activeUser);
      onDataUpdate(res.payload);
      onToast('Status modul diperbarui.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal mengubah status', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-gold-400">
            <Blocks className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-navy-900">Arsitektur Modular Bertahap</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Platform ini dirancang agar fitur baru LPKP dapat ditambahkan satu per satu tanpa mengganggu modul yang sudah berjalan.
            </p>
          </div>
        </div>
        {activeUser.role === 'Admin LPKP' && (
          <button
            onClick={() => setShowAdd(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-500"
          >
            <Plus className="h-4 w-4" /> Tambah Slot Modul
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {data.modules.map(mod => {
          const isActive = mod.status === 'active';
          return (
            <div
              key={mod.id}
              className={cn(
                'flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs',
                isActive ? 'border-emerald-300 ring-2 ring-emerald-500/10' : 'border-slate-200'
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-navy-900 px-2 py-0.5 font-mono text-[10px] font-bold text-gold-400">
                      {mod.code}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {mod.phase}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                      isActive
                        ? 'bg-emerald-100 text-emerald-700'
                        : mod.status === 'beta'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    {isActive ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                    {isActive ? 'Aktif' : mod.status === 'beta' ? 'Beta' : 'Terjadwal'}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-extrabold text-navy-900">{mod.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{mod.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {mod.features.map(f => (
                    <span key={f} className="rounded-lg bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200">
                      {f}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-[11px] font-semibold text-slate-500">PIC: {mod.owner}</span>
                {mod.id === 'mku' ? (
                  <button
                    onClick={() => onNavigate('mku-classes')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline"
                  >
                    Buka Modul <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : activeUser.role === 'Admin LPKP' ? (
                  <select
                    value={mod.status}
                    onChange={e => handleStatus(mod.id, e.target.value as 'active' | 'beta' | 'planned')}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700"
                  >
                    <option value="planned">Terjadwal</option>
                    <option value="beta">Siap Uji (Beta)</option>
                    <option value="active">Aktif</option>
                  </select>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Developer Extension Note */}
      <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-slate-200">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
          <Code2 className="h-4 w-4" />
          Struktur Pengembangan Bertahap
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          Setiap fitur baru cukup ditambahkan sebagai folder baru di <code className="rounded bg-white/10 px-1.5 py-0.5 text-white">src/modules/&lt;nama-modul&gt;/</code>, lalu daftarkan rute &amp; endpoint API-nya di <code className="rounded bg-white/10 px-1.5 py-0.5 text-white">server/index.mjs</code>. Modul <strong className="text-white">MKU</strong> (<code className="rounded bg-white/10 px-1.5 py-0.5 text-white">src/modules/mku/</code>) menjadi template acuan bagi Tahap 2 (Kurikulum &amp; OBE), Tahap 3 (RPS/RTM), dan Tahap 4 (Monev &amp; AMI).
        </p>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-navy-900">Tambah Slot Modul LPKP</h3>
              <button onClick={() => setShowAdd(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">Nama Modul *</label>
                <input
                  required
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="cth: MBKM & Konversi SKS"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Tahap</label>
                  <input
                    value={form.phase}
                    onChange={e => setForm({ ...form, phase: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">PIC / Pemilik</label>
                  <input
                    value={form.owner}
                    onChange={e => setForm({ ...form, owner: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Deskripsi</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="Jelaskan ruang lingkup fitur..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">Daftar Fitur (pisahkan koma)</label>
                <input
                  value={form.features}
                  onChange={e => setForm({ ...form, features: e.target.value })}
                  placeholder="Pendaftaran, Validasi Prodi, Rekap Nilai"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600">
                  Batal
                </button>
                <button type="submit" className="rounded-xl bg-navy-900 px-4 py-2 font-bold text-white">
                  Simpan Modul
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
