import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Circle,
  ExternalLink,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import type { ActiveUser, BootstrapPayload, SopStage } from '../../types';
import { cn } from '../../lib/utils';
import { updateSopStage } from '../../lib/api';

interface MkuSopPageProps {
  data: BootstrapPayload;
  activeUser: ActiveUser;
  onDataUpdate: (payload: BootstrapPayload) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function MkuSopPage({ data, activeUser, onDataUpdate, onToast }: MkuSopPageProps) {
  const [showPdf, setShowPdf] = useState(true);
  const [editingStep, setEditingStep] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const canEdit = activeUser.role === 'Admin LPKP' || activeUser.role === 'Wakil Rektor 1';

  const handleStatusChange = async (stage: SopStage, status: 'done' | 'in_progress' | 'pending') => {
    try {
      const res = await updateSopStage(stage.step, { status }, activeUser);
      onDataUpdate(res.payload);
      onToast(`Tahap ${stage.step} diperbarui menjadi "${status === 'done' ? 'Selesai' : status === 'in_progress' ? 'Berjalan' : 'Menunggu'}".`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal memperbarui tahap SOP', 'error');
    }
  };

  const handleSaveNote = async (stage: SopStage) => {
    try {
      const res = await updateSopStage(stage.step, { notes: noteDraft }, activeUser);
      onDataUpdate(res.payload);
      setEditingStep(null);
      onToast('Catatan tahap SOP tersimpan.', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan catatan', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* SOP Header Metadata */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-navy-900 px-2.5 py-1 font-mono text-xs font-bold text-gold-400">
                {data.meta.sopCode}
              </span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                Tanggal: {data.meta.sopDate}
              </span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                Revisi: {data.meta.sopRevision}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-extrabold text-navy-900">
              Standar Operasional Prosedur — Mata Kuliah Universitas (MKU)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {data.meta.unit} · {data.meta.institution}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowPdf(v => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-navy-900 hover:bg-slate-100"
            >
              <FileText className="h-4 w-4 text-brand-600" />
              {showPdf ? 'Sembunyikan PDF' : 'Tampilkan PDF SOP'}
            </button>
            <a
              href="https://drive.google.com/file/d/1_7qpYDwzecr5t7p5XnN-zzXxJ4HsxSoI/view"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-500"
            >
              <ExternalLink className="h-4 w-4" /> Buka di GDrive
            </a>
          </div>
        </div>

        {/* Signatories Grid */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {data.meta.officials.map(off => (
            <div key={off.role} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{off.role}</div>
              <div className="mt-1 text-xs font-bold text-navy-900 leading-snug">{off.name}</div>
              <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-brand-600">
                <ShieldCheck className="h-3 w-3 shrink-0" />
                <span className="truncate">{off.title}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive 10-stage Flow + Optional PDF Viewer */}
      <div className={cn('grid grid-cols-1 gap-6', showPdf && 'xl:grid-cols-12')}>
        <div className={cn('space-y-2.5', showPdf ? 'xl:col-span-7' : '')}>
          {data.sopStages.map(stage => {
            const isDone = stage.status === 'done';
            const isProgress = stage.status === 'in_progress';
            return (
              <div
                key={stage.step}
                className={cn(
                  'rounded-2xl border bg-white p-4 shadow-2xs transition',
                  isProgress ? 'border-brand-500/50 ring-2 ring-brand-500/10' : isDone ? 'border-emerald-200' : 'border-slate-200'
                )}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                        isDone
                          ? 'bg-emerald-100 text-emerald-700'
                          : isProgress
                            ? 'bg-brand-600 text-white'
                            : 'bg-slate-100 text-slate-500'
                      )}
                    >
                      {isDone ? <CheckCircle2 className="h-4 w-4" /> : isProgress ? <Clock className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-400">TAHAP {stage.step}</span>
                        <h4 className="text-sm font-extrabold text-navy-900">{stage.title}</h4>
                        {stage.sla && stage.sla !== '-' && (
                          <span className="rounded-full bg-gold-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-300">
                            SLA: {stage.sla}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>PIC: <strong className="text-slate-700">{stage.owner}</strong></span>
                        <span>·</span>
                        <span>Dokumen: <strong className="text-slate-700">{stage.document}</strong></span>
                      </div>
                      {editingStep === stage.step ? (
                        <div className="mt-2 flex gap-2">
                          <input
                            value={noteDraft}
                            onChange={e => setNoteDraft(e.target.value)}
                            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs outline-none focus:border-brand-500"
                          />
                          <button
                            onClick={() => handleSaveNote(stage)}
                            className="rounded-lg bg-navy-900 px-2.5 py-1 text-xs font-bold text-white"
                          >
                            Simpan
                          </button>
                          <button
                            onClick={() => setEditingStep(null)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-600">
                          <span>{stage.notes}</span>
                          {canEdit && (
                            <button
                              onClick={() => {
                                setEditingStep(stage.step);
                                setNoteDraft(stage.notes);
                              }}
                              className="text-[11px] font-semibold text-brand-600 hover:underline"
                            >
                              Edit catatan
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {canEdit ? (
                    <select
                      value={stage.status}
                      onChange={e => handleStatusChange(stage, e.target.value as 'done' | 'in_progress' | 'pending')}
                      className={cn(
                        'shrink-0 rounded-xl border px-2.5 py-1.5 text-xs font-bold outline-none',
                        isDone
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : isProgress
                            ? 'border-brand-500/40 bg-brand-50 text-brand-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                      )}
                    >
                      <option value="pending">Menunggu</option>
                      <option value="in_progress">Berjalan</option>
                      <option value="done">Selesai</option>
                    </select>
                  ) : (
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold',
                        isDone
                          ? 'bg-emerald-100 text-emerald-700'
                          : isProgress
                            ? 'bg-brand-50 text-brand-600'
                            : 'bg-slate-100 text-slate-500'
                      )}
                    >
                      {isDone ? 'Selesai' : isProgress ? 'Berjalan' : 'Menunggu'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {showPdf && (
          <div className="xl:col-span-5">
            <div className="sticky top-20 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <span className="text-xs font-bold text-navy-900">Dokumen Asli: SOP - MKU.pdf</span>
                <a
                  href="/source/SOP-MKU.pdf"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-bold text-brand-600 hover:underline"
                >
                  Tab Baru ↗
                </a>
              </div>
              <iframe
                title="SOP MKU UNIPMA PDF"
                src="/source/SOP-MKU.pdf"
                className="h-[680px] w-full bg-slate-100"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
