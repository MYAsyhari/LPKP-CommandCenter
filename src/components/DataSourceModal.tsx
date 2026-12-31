import React, { useState } from 'react';
import { X, RefreshCw, ExternalLink, CheckCircle2, AlertCircle } from 'lucide-react';
import type { ActiveUser, BootstrapPayload } from '../types';
import { formatDateTime } from '../lib/utils';
import { syncFromGoogleSheet, updateDataSources } from '../lib/api';

interface DataSourceModalProps {
  data: BootstrapPayload;
  activeUser: ActiveUser;
  onClose: () => void;
  onDataUpdate: (payload: BootstrapPayload) => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function DataSourceModal({
  data,
  activeUser,
  onClose,
  onDataUpdate,
  onToast,
}: DataSourceModalProps) {
  const [spreadsheetUrl, setSpreadsheetUrl] = useState(data.dataSources.spreadsheetUrl);
  const [driveFolderUrl, setDriveFolderUrl] = useState(data.dataSources.driveFolderUrl);
  const [sopUrl, setSopUrl] = useState(data.dataSources.sopUrl);
  const [activeSemester, setActiveSemester] = useState(data.dataSources.activeSemester);
  const [syncMode, setSyncMode] = useState<'merge' | 'replace'>('merge');
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const res = await updateDataSources(
        { spreadsheetUrl, driveFolderUrl, sopUrl, activeSemester },
        activeUser
      );
      onDataUpdate(res.payload);
      onToast('URL sumber data berhasil disimpan.', 'success');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.');
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    setErrorMsg(null);
    setSyncing(true);
    try {
      const res = await syncFromGoogleSheet({ spreadsheetUrl, mode: syncMode }, activeUser);
      onDataUpdate(res.payload);
      onToast(res.message, 'success');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi dari Google Sheets.';
      setErrorMsg(msg);
      onToast(msg, 'error');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-xl rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-[#172233]">Sumber Data Google Drive</h2>
            <p className="text-xs text-slate-500">
              Kelola tautan spreadsheet dan folder dokumen yang menjadi rujukan sistem.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5 text-xs">
          {/* Status bar */}
          <div
            className={`flex items-start gap-2.5 rounded-md border px-3 py-2.5 ${
              data.dataSources.lastSyncStatus === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {data.dataSources.lastSyncStatus === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            )}
            <div className="min-w-0 flex-1">
              <div className="font-semibold">
                Sinkronisasi terakhir: {formatDateTime(data.dataSources.lastSyncedAt)}
              </div>
              <div className="mt-0.5 text-[11px] opacity-90">{data.dataSources.lastSyncMessage}</div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-semibold text-slate-700">URL Spreadsheet MKU (Google Sheets / Excel di Drive)</label>
              {spreadsheetUrl && (
                <a
                  href={spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#245494] hover:underline"
                >
                  Buka <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <input
              type="url"
              required
              value={spreadsheetUrl}
              onChange={e => setSpreadsheetUrl(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-[11px] text-slate-800 outline-none focus:border-[#245494]"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Anda dapat mengganti tautan ke spreadsheet semester lain kapan saja. Pastikan akses berbagi minimal <em>"Siapa saja dengan link dapat melihat"</em>.
            </p>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="font-semibold text-slate-700">URL Folder Permohonan Prodi (Google Drive)</label>
              {driveFolderUrl && (
                <a
                  href={driveFolderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#245494] hover:underline"
                >
                  Buka <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <input
              type="url"
              value={driveFolderUrl}
              onChange={e => setDriveFolderUrl(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-[11px] text-slate-800 outline-none focus:border-[#245494]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-slate-700">URL Dokumen SOP MKU</label>
              <input
                type="url"
                value={sopUrl}
                onChange={e => setSopUrl(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-[11px] text-slate-800 outline-none focus:border-[#245494]"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Semester Aktif</label>
              <input
                value={activeSemester}
                onChange={e => setActiveSemester(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#245494]"
              />
            </div>
          </div>

          {/* Sync controls */}
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 font-semibold text-slate-700">Tarik Ulang Data dari URL Spreadsheet</div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <select
                value={syncMode}
                onChange={e => setSyncMode(e.target.value as 'merge' | 'replace')}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none"
              >
                <option value="merge">Gabung (pertahankan jadwal kalender yang sudah diisi)</option>
                <option value="replace">Timpa penuh (ikuti persis isi spreadsheet)</option>
              </select>
              <button
                type="button"
                disabled={syncing}
                onClick={handleSync}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#1B365D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#254878] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Menarik Data...' : 'Tarik dari GDrive'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-3">
            <span className="text-[11px] text-slate-500">
              Untuk memperbarui file di GDrive, unduh hasil ekspor <code>.xlsx</code> lalu unggah kembali.
            </span>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-[#245494] px-3.5 py-1.5 font-semibold text-white hover:bg-[#1E4780] disabled:opacity-60"
              >
                {saving ? 'Menyimpan...' : 'Simpan URL'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
