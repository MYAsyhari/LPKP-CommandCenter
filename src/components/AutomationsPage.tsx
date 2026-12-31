import React, { useState } from 'react';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Wand2,
  FileSearch,
  MessageSquare,
  Copy,
  Check,
  Download,
  RotateCcw,
  ExternalLink,
} from 'lucide-react';
import type { ActiveUser, BootstrapPayload } from '../types';
import {
  cn,
  generateAnnouncementLetter,
  generateCoordinatorMessage,
} from '../lib/utils';
import { resetSeedData, runAutoSchedule } from '../lib/api';

interface AutomationsPageProps {
  data: BootstrapPayload;
  activeUser: ActiveUser;
  onDataUpdate: (payload: BootstrapPayload) => void;
  onNavigateToClasses: (courseId?: string) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function AutomationsPage({
  data,
  activeUser,
  onDataUpdate,
  onNavigateToClasses,
  onToast,
}: AutomationsPageProps) {
  const [targetCourse, setTargetCourse] = useState('all');
  const [previewProposals, setPreviewProposals] = useState<Array<{
    id: string;
    courseShortName: string;
    prodi: string;
    className: string;
    day: string;
    timeSlot: string;
    room: string;
    lecturer: string;
  }> | null>(null);
  const [busy, setBusy] = useState(false);

  const [msgMode, setMsgMode] = useState<'wa' | 'surat'>('wa');
  const [msgCourseId, setMsgCourseId] = useState(data.mkuCourses[0]?.id || 'pai');
  const [copied, setCopied] = useState(false);

  const selectedCourseObj = data.mkuCourses.find(c => c.id === msgCourseId) || data.mkuCourses[0];
  const draftText =
    msgMode === 'wa' && selectedCourseObj
      ? generateCoordinatorMessage(selectedCourseObj, data.mkuClasses, data.meta.activeSemester)
      : generateAnnouncementLetter(data.mkuCourses, data.mkuClasses, data.meta.activeSemester);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(draftText);
    setCopied(true);
    onToast('Teks draft berhasil disalin ke clipboard!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePreviewSchedule = async () => {
    setBusy(true);
    try {
      const res = await runAutoSchedule({ courseId: targetCourse, onlyEmpty: true, dryRun: true }, activeUser);
      setPreviewProposals(res.proposals);
      onToast(`Simulasi menemukan slot bebas bentrok untuk ${res.count} kelas.`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menjalankan simulasi', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleApplySchedule = async () => {
    if (!window.confirm('Terapkan jadwal otomatis (bebas bentrok ruang & dosen) ke seluruh kelas yang belum terjadwal?')) return;
    setBusy(true);
    try {
      const res = await runAutoSchedule({ courseId: targetCourse, onlyEmpty: true, dryRun: false }, activeUser);
      if (res.payload) onDataUpdate(res.payload);
      setPreviewProposals(null);
      onToast(`Berhasil menjadwalkan otomatis ${res.count} kelas!`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menerapkan jadwal', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Muat ulang seluruh data kelas dari file sumber MKU-Data.xlsx? Perubahan manual akan kembali ke kondisi awal spreadsheet.')) return;
    try {
      const res = await resetSeedData(activeUser);
      onDataUpdate(res.payload);
      setPreviewProposals(null);
      onToast('Database berhasil di-reset dari MKU-Data.xlsx & GDrive index.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal reset data', 'error');
    }
  };

  const auditGapCount = data.prodiAudit.filter(p => p.status !== 'lengkap').length;

  return (
    <div className="space-y-6">
      {/* Automation Card 1: Smart Auto-Scheduler */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <Wand2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-navy-900">1. Auto-Scheduler Ruang &amp; Waktu (Bebas Bentrok)</h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Otomatis mengisi <strong>Hari, Jam, dan Ruang</strong> bagi kelas yang masih kosong dengan mengikuti aturan sheet{' '}
                <em>Pembagian Ruang</em> UNIPMA (Agama: Senin, KWU: Selasa, B. Indo: Rabu, B. Inggris/Ke-PGRI-an: Kamis, Ngawi: Rabu, Kelas Pagi vs Sore).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={targetCourse}
              onChange={e => setTargetCourse(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="all">Semua MKU Kosong</option>
              {data.mkuCourses.map(c => (
                <option key={c.id} value={c.id}>{c.shortName}</option>
              ))}
            </select>
            <button
              disabled={busy}
              onClick={handlePreviewSchedule}
              className="rounded-xl border border-brand-500/40 bg-brand-50 px-3.5 py-2 text-xs font-bold text-brand-700 transition hover:bg-brand-100 disabled:opacity-60"
            >
              Pratinjau (Dry Run)
            </button>
            <button
              disabled={busy || activeUser.role !== 'Admin LPKP'}
              onClick={handleApplySchedule}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-navy-800 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-gold-400" />
              Terapkan Otomatis
            </button>
          </div>
        </div>

        {previewProposals && (
          <div className="mt-4 overflow-hidden rounded-xl border border-brand-500/20 bg-slate-50">
            <div className="flex items-center justify-between border-b border-slate-200 bg-brand-50/70 px-4 py-2 text-xs">
              <span className="font-bold text-navy-900">Hasil Simulasi: {previewProposals.length} kelas akan diplot</span>
              <button onClick={() => setPreviewProposals(null)} className="text-slate-500 hover:underline">Tutup</button>
            </div>
            <div className="max-h-60 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-white text-[10px] font-bold uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-2">MKU</th>
                    <th className="px-3 py-2">Prodi &amp; Kelas</th>
                    <th className="px-3 py-2">Usulan Hari</th>
                    <th className="px-3 py-2">Usulan Jam</th>
                    <th className="px-3 py-2">Usulan Ruang</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {previewProposals.slice(0, 40).map(p => (
                    <tr key={p.id}>
                      <td className="px-4 py-2 font-semibold text-navy-900">{p.courseShortName}</td>
                      <td className="px-3 py-2 text-slate-700">{p.prodi} · {p.className}</td>
                      <td className="px-3 py-2 font-semibold text-brand-700">{p.day}</td>
                      <td className="px-3 py-2 font-mono">{p.timeSlot}</td>
                      <td className="px-3 py-2 font-semibold">{p.room}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Automation Card 2: Conflict Detector */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                data.conflicts.length > 0 ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'
              )}
            >
              {data.conflicts.length > 0 ? <AlertTriangle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-navy-900">2. Detektor Bentrok Jadwal Real-Time</h3>
              <p className="text-xs text-slate-600">
                Memeriksa tumpang tindih <strong>dosen pengampu</strong> dan <strong>ruang kuliah</strong> lintas seluruh 9 MKU (mengecualikan kelas gabung yang diberi kode sama).
              </p>
            </div>
          </div>
          <span
            className={cn(
              'shrink-0 rounded-full px-3 py-1 text-xs font-extrabold',
              data.conflicts.length > 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
            )}
          >
            {data.conflicts.length > 0 ? `${data.conflicts.length} Bentrok` : '0 Bentrok (Aman)'}
          </span>
        </div>

        {data.conflicts.length > 0 && (
          <div className="mt-4 space-y-2">
            {data.conflicts.map(cf => (
              <div
                key={cf.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="mr-2 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    {cf.type === 'room' ? 'Bentrok Ruang' : 'Bentrok Dosen'}
                  </span>
                  <span className="font-semibold text-red-900">{cf.message}</span>
                </div>
                <button
                  onClick={() => onNavigateToClasses()}
                  className="shrink-0 rounded-lg bg-white px-3 py-1.5 font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-100"
                >
                  Perbaiki →
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Automation Card 3: Audit Surat Permohonan Prodi vs Spreadsheet */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <FileSearch className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-navy-900">3. Audit Otomatis: 24 Surat Prodi vs Rekap MKU</h3>
              <p className="text-xs text-slate-600">
                Mendeteksi otomatis Prodi yang sudah mengunggah surat di Google Drive tetapi belum masuk rekap Excel, atau sebaliknya.
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
            {auditGapCount} Prodi Perlu Dicek
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Fakultas / Program Studi</th>
                  <th className="px-3 py-2.5 text-center">Surat PDF</th>
                  <th className="px-3 py-2.5 text-center">Kelas di Rekap</th>
                  <th className="px-3 py-2.5">Status Audit</th>
                  <th className="px-4 py-2.5 text-right">Dokumen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.prodiAudit.map(row => (
                  <tr
                    key={row.key}
                    className={cn(
                      row.status === 'surat_belum_direkap'
                        ? 'bg-amber-50/70'
                        : row.status === 'belum_ada_surat'
                          ? 'bg-red-50/60'
                          : ''
                    )}
                  >
                    <td className="px-4 py-2.5">
                      <span className="font-bold text-navy-900">{row.prodi}</span>
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {row.faculty}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono font-bold tabular-nums">{row.documents.length}</td>
                    <td className="px-3 py-2.5 text-center font-mono font-bold tabular-nums">{row.classCount}</td>
                    <td className="px-3 py-2.5">
                      {row.status === 'lengkap' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Lengkap
                        </span>
                      ) : row.status === 'surat_belum_direkap' ? (
                        <span className="inline-flex rounded-full bg-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          Ada Surat, Belum Masuk Rekap
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                          Belum Ada Surat PDF
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {row.documents[0] ? (
                        <a
                          href={row.documents[0].url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline"
                        >
                          Lihat PDF <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Automation Card 4: Generator Pesan WA & Draft Surat Edaran */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-navy-900">4. Generator Pesan Koordinator &amp; Draft Surat Edaran</h3>
              <p className="text-xs text-slate-600">
                Otomatis menyusun pengingat WhatsApp per Koordinator MKU (lengkap dengan jumlah kelas yang belum diisi) atau draft Surat Edaran Tahap 8 SOP.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              <button
                onClick={() => setMsgMode('wa')}
                className={cn('rounded-lg px-3 py-1 transition', msgMode === 'wa' ? 'bg-white text-navy-900 shadow-xs' : 'text-slate-500')}
              >
                WhatsApp Koord.
              </button>
              <button
                onClick={() => setMsgMode('surat')}
                className={cn('rounded-lg px-3 py-1 transition', msgMode === 'surat' ? 'bg-white text-navy-900 shadow-xs' : 'text-slate-500')}
              >
                Surat Edaran (Tahap 8)
              </button>
            </div>
            {msgMode === 'wa' && (
              <select
                value={msgCourseId}
                onChange={e => setMsgCourseId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none"
              >
                {data.mkuCourses.map(c => (
                  <option key={c.id} value={c.id}>{c.shortName}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="relative">
          <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 font-sans text-xs leading-relaxed text-slate-800">
            {draftText}
          </pre>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-gold-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Tersalin!' : 'Salin Draft'}
            </button>
            {msgMode === 'wa' && (
              <a
                href={`https://wa.me/?text=${encodeURIComponent(draftText)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Buka WhatsApp Web ↗
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Automation Card 5: Export / Reset */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <h3 className="text-sm font-extrabold text-navy-900">5. Sinkronisasi &amp; Ekspor Workbook Excel (Multi-Sheet)</h3>
          <p className="text-xs text-slate-600">
            Unduh seluruh hasil pembagian kelas dalam 1 file <code>.xlsx</code> (sheet Rekapitulasi otomatis + Jadwal Ruang + 9 sheet MKU) atau reset ulang ke file sumber.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <a
            href="/api/automations/export-xlsx"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
          >
            <Download className="h-4 w-4" /> Export Excel (.xlsx)
          </a>
          {activeUser.role === 'Admin LPKP' && (
            <button
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset dari Excel Sumber
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
