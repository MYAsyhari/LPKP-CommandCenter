import React from 'react';
import { ArrowLeft, Award, CalendarClock, Laptop } from 'lucide-react';
import type { ModuleItem } from '../types';

interface ComingSoonModuleProps {
  module: ModuleItem;
  onBack: () => void;
}

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  rpl: Award,
  'semester-antara': CalendarClock,
  elma: Laptop,
};

export function ComingSoonModule({ module, onBack }: ComingSoonModuleProps) {
  const Icon = ICONS[module.id] || Award;

  return (
    <div className="mx-auto max-w-2xl py-8">
      <div className="rounded-lg border border-[#DDE2E8] bg-white p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600">
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                {module.code}
              </span>
              <span className="text-xs text-slate-500">{module.phase} · Belum Diaktifkan</span>
            </div>
            <h1 className="mt-2 text-lg font-bold text-[#172233]">{module.name}</h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{module.description}</p>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <div className="mb-2 text-xs font-semibold text-slate-700">Rencana ruang lingkup fitur:</div>
          <ul className="list-inside list-disc space-y-1 text-xs text-slate-600">
            {module.features.map(f => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <div className="mt-3 text-[11px] text-slate-500">Penanggung jawab: {module.owner}</div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
