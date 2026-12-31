import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  UploadCloud,
  FileText,
  ExternalLink,
  Download,
  CheckCircle2,
  Trash2,
  FolderOpen,
  X,
  HardDrive,
} from 'lucide-react';
import type { ActiveUser, BootstrapPayload, DocumentItem } from '../types';
import { cn, formatBytes, formatDateTime, getCategoryLabel } from '../lib/utils';
import { deleteDocument, toggleVerifyDocument, uploadDocument } from '../lib/api';

interface DataCenterPageProps {
  data: BootstrapPayload;
  activeUser: ActiveUser;
  onDataUpdate: (payload: BootstrapPayload) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function DataCenterPage({ data, activeUser, onDataUpdate, onToast }: DataCenterPageProps) {
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    title: '',
    category: 'permohonan_prodi',
    faculty: 'FKIP',
    prodi: activeUser.scopeProdi || 'PGSD',
    semester: data.meta.activeSemester,
    notes: '',
  });
  const [pickedFile, setPickedFile] = useState<File | null>(null);

  const faculties = ['all', 'FEB', 'FH', 'FIKS', 'FKIP', 'FT', 'LPKP'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.documents.filter(d => {
      if (facultyFilter !== 'all' && d.faculty !== facultyFilter) return false;
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (q) {
        const hay = `${d.title} ${d.fileName} ${d.faculty} ${d.prodi} ${d.notes} ${d.uploadedBy}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.documents, facultyFilter, categoryFilter, search]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickedFile) {
      onToast('Pilih file terlebih dahulu.', 'error');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', pickedFile);
      fd.append('title', form.title || pickedFile.name);
      fd.append('category', form.category);
      fd.append('faculty', form.faculty);
      fd.append('prodi', form.prodi);
      fd.append('semester', form.semester);
      fd.append('notes', form.notes);
      const res = await uploadDocument(fd, activeUser);
      onDataUpdate(res.payload);
      setShowUpload(false);
      setPickedFile(null);
      setForm({ ...form, title: '', notes: '' });
      onToast('Dokumen berhasil diunggah ke LPKP Data Center!', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunggah file', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleVerify = async (doc: DocumentItem) => {
    try {
      const res = await toggleVerifyDocument(doc.id, !doc.verified, activeUser);
      onDataUpdate(res.payload);
      onToast(doc.verified ? 'Status verifikasi dicabut.' : 'Dokumen diverifikasi!', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal mengubah status', 'error');
    }
  };

  const handleDelete = async (doc: DocumentItem) => {
    if (!window.confirm(`Hapus dokumen "${doc.title}" dari indeks Data Center?`)) return;
    try {
      const res = await deleteDocument(doc.id, activeUser);
      onDataUpdate(res.payload);
      onToast('Dokumen berhasil dihapus.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus dokumen', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Action Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-extrabold text-navy-900">Repositori Multi-Pengguna LPKP</h2>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Menyatukan <strong>{data.documents.filter(d => d.source === 'gdrive').length} arsip Google Drive</strong> dari 5 folder fakultas, dokumen master SOP/Excel, dan unggahan langsung Prodi/Koordinator.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <a
            href="https://drive.google.com/drive/folders/1Cm9LdUw6AChZu8GJm6XaI_2O_tGGZCOX?usp=sharing"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Folder GDrive Asli
          </a>
          <button
            onClick={() => setShowUpload(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-brand-500"
          >
            <UploadCloud className="h-4 w-4" /> Upload Dokumen
          </button>
        </div>
      </div>

      {/* Faculty Folder Tabs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
        {faculties.map(fac => {
          const count = fac === 'all' ? data.documents.length : data.documents.filter(d => d.faculty === fac).length;
          const active = facultyFilter === fac;
          return (
            <button
              key={fac}
              onClick={() => setFacultyFilter(fac)}
              className={cn(
                'flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition',
                active
                  ? 'border-navy-900 bg-navy-900 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-brand-500/40'
              )}
            >
              <span className="flex items-center gap-2 text-xs font-bold">
                <FolderOpen className={cn('h-4 w-4', active ? 'text-gold-400' : 'text-amber-500')} />
                {fac === 'all' ? 'Semua' : fac}
              </span>
              <span className={cn('font-mono text-[11px] font-bold tabular-nums', active ? 'text-gold-400' : 'text-slate-400')}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Category */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari nama file, program studi, fakultas, pengunggah..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-brand-500 focus:bg-white"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none"
        >
          <option value="all">Semua Kategori</option>
          <option value="permohonan_prodi">Permohonan Prodi</option>
          <option value="sop">SOP Resmi</option>
          <option value="rekap_excel">Rekap Excel</option>
          <option value="rps_rtm">RPS / RTM</option>
          <option value="surat_edaran">Surat Edaran</option>
          <option value="lainnya">Lainnya</option>
        </select>
      </div>

      {/* Documents List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Dokumen</th>
                <th className="px-3 py-3">Kategori</th>
                <th className="px-3 py-3">Fakultas / Prodi</th>
                <th className="px-3 py-3">Sumber / Pengunggah</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm text-slate-400">
                    Tidak ada dokumen pada filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map(doc => (
                  <tr key={doc.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <div
                          className={cn(
                            'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                            doc.category === 'rekap_excel'
                              ? 'bg-emerald-100 text-emerald-700'
                              : doc.category === 'sop'
                                ? 'bg-navy-900 text-gold-400'
                                : 'bg-red-50 text-red-600'
                          )}
                        >
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="max-w-sm truncate font-bold text-navy-900">{doc.title}</div>
                          <div className="text-[11px] text-slate-400">
                            {formatBytes(doc.sizeBytes)} · {formatDateTime(doc.uploadedAt)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {getCategoryLabel(doc.category)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-800">{doc.prodi}</div>
                      <div className="text-[11px] text-slate-500">{doc.faculty}</div>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          'inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase',
                          doc.source === 'upload'
                            ? 'bg-brand-50 text-brand-600'
                            : doc.source === 'local'
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-amber-50 text-amber-800'
                        )}
                      >
                        {doc.source === 'upload' ? 'Upload Web' : doc.source === 'local' ? 'Master Lokal' : 'Google Drive'}
                      </span>
                      <div className="mt-0.5 text-[11px] text-slate-500">{doc.uploadedBy}</div>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        disabled={activeUser.role !== 'Admin LPKP'}
                        onClick={() => handleVerify(doc)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition',
                          doc.verified
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        )}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {doc.verified ? 'Terverifikasi' : 'Menunggu'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          {doc.source === 'gdrive' ? <ExternalLink className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                          Buka
                        </a>
                        {doc.source !== 'local' && activeUser.role === 'Admin LPKP' && (
                          <button
                            onClick={() => handleDelete(doc)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="Hapus"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-navy-900">Upload Dokumen ke Data Center</h3>
              <button onClick={() => setShowUpload(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleUpload} className="space-y-3 text-xs">
              <div
                onClick={() => fileRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-500/40 bg-brand-50/40 px-4 py-7 text-center transition hover:bg-brand-50"
              >
                <UploadCloud className="h-8 w-8 text-brand-600" />
                <div className="mt-2 font-bold text-navy-900">
                  {pickedFile ? pickedFile.name : 'Klik untuk memilih file (PDF, XLSX, DOCX)'}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {pickedFile ? `${formatBytes(pickedFile.size)} siap diunggah` : 'Maksimal 25 MB · Tersimpan langsung di server LPKP'}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.xlsx,.xls,.doc,.docx,.png,.jpg,.jpeg"
                  className="hidden"
                  onChange={e => {
                    const f = e.target.files?.[0] || null;
                    setPickedFile(f);
                    if (f && !form.title) setForm(prev => ({ ...prev, title: f.name }));
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">Judul Dokumen</label>
                  <input
                    value={form.title}
                    onChange={e => setForm({ ...form, title: e.target.value })}
                    placeholder="cth: Surat Permohonan MKU Prodi X Genap 2026/2027"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Kategori</label>
                  <select
                    value={form.category}
                    onChange={e => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  >
                    <option value="permohonan_prodi">Permohonan Prodi</option>
                    <option value="rps_rtm">RPS / RTM</option>
                    <option value="surat_edaran">Surat Edaran</option>
                    <option value="rekap_excel">Rekap Excel</option>
                    <option value="sop">SOP Resmi</option>
                    <option value="lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Fakultas</label>
                  <select
                    value={form.faculty}
                    onChange={e => setForm({ ...form, faculty: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  >
                    {['FEB', 'FH', 'FIKS', 'FKIP', 'FT', 'LPKP'].map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Program Studi</label>
                  <input
                    value={form.prodi}
                    onChange={e => setForm({ ...form, prodi: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">Semester</label>
                  <input
                    value={form.semester}
                    onChange={e => setForm({ ...form, semester: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block font-bold text-slate-700">Catatan</label>
                  <input
                    value={form.notes}
                    onChange={e => setForm({ ...form, notes: e.target.value })}
                    placeholder="Keterangan tambahan (opsional)"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-slate-600"
                >
                  Batal
                </button>
                <button
                  disabled={uploading}
                  type="submit"
                  className="rounded-xl bg-navy-900 px-4 py-2 font-bold text-white hover:bg-navy-800 disabled:opacity-60"
                >
                  {uploading ? 'Mengunggah...' : 'Simpan & Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
