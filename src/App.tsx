import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import type { ActiveUser, BootstrapPayload, PageId } from './types';
import { fetchBootstrap } from './lib/api';
import { Layout } from './components/Layout';
import { OverviewPage } from './components/OverviewPage';
import { DataCenterPage } from './components/DataCenterPage';
import { AutomationsPage } from './components/AutomationsPage';
import { ModulesPage } from './components/ModulesPage';
import { MkuClassesPage } from './modules/mku/MkuClassesPage';
import { MkuSchedulePage } from './modules/mku/MkuSchedulePage';
import { MkuLecturersPage } from './modules/mku/MkuLecturersPage';
import { MkuSopPage } from './modules/mku/MkuSopPage';

export function App() {
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<PageId>('overview');
  const [courseFilterIntent, setCourseFilterIntent] = useState<string>('all');
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'error' } | null>(null);
  const [activeUser, setActiveUser] = useState<ActiveUser>({
    name: 'Moch Yusuf Asyhari, M.Kom.',
    role: 'Admin LPKP',
  });

  const showToast = (msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    fetchBootstrap()
      .then(payload => setData(payload))
      .catch(err => setError(err instanceof Error ? err.message : 'Gagal memuat data LPKP.'));
  }, []);

  const navigate = (nextPage: PageId, courseFilter?: string) => {
    if (courseFilter) setCourseFilterIntent(courseFilter);
    else if (nextPage !== 'mku-classes') setCourseFilterIntent('all');
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6FA] p-6">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="mt-3 text-base font-extrabold text-navy-900">Tidak Terhubung ke Server LPKP</h1>
          <p className="mt-1 text-xs text-slate-600">{error}</p>
          <p className="mt-3 text-[11px] text-slate-400">
            Pastikan backend berjalan melalui <code className="rounded bg-slate-100 px-1.5 py-0.5">pnpm start</code> (port 3001).
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white"
          >
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F4F6FA]">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
        <p className="text-xs font-semibold text-slate-600">Memuat LPKP Command &amp; Data Center...</p>
      </div>
    );
  }

  return (
    <Layout
      data={data}
      page={page}
      onNavigate={navigate}
      activeUser={activeUser}
      onChangeUser={u => {
        setActiveUser(u);
        showToast(`Mode aktif beralih ke ${u.role} (${u.name}).`, 'success');
      }}
    >
      {page === 'overview' && <OverviewPage data={data} onNavigate={navigate} />}
      {page === 'mku-classes' && (
        <MkuClassesPage
          data={data}
          activeUser={activeUser}
          initialCourseFilter={courseFilterIntent}
          onDataUpdate={setData}
          onToast={showToast}
        />
      )}
      {page === 'mku-schedule' && (
        <MkuSchedulePage
          data={data}
          activeUser={activeUser}
          onDataUpdate={setData}
          onNavigateToClasses={courseId => navigate('mku-classes', courseId)}
          onToast={showToast}
        />
      )}
      {page === 'mku-lecturers' && (
        <MkuLecturersPage
          data={data}
          activeUser={activeUser}
          onDataUpdate={setData}
          onToast={showToast}
        />
      )}
      {page === 'mku-sop' && (
        <MkuSopPage
          data={data}
          activeUser={activeUser}
          onDataUpdate={setData}
          onToast={showToast}
        />
      )}
      {page === 'data-center' && (
        <DataCenterPage
          data={data}
          activeUser={activeUser}
          onDataUpdate={setData}
          onToast={showToast}
        />
      )}
      {page === 'automations' && (
        <AutomationsPage
          data={data}
          activeUser={activeUser}
          onDataUpdate={setData}
          onNavigateToClasses={courseId => navigate('mku-classes', courseId)}
          onToast={showToast}
        />
      )}
      {page === 'modules' && (
        <ModulesPage
          data={data}
          activeUser={activeUser}
          onDataUpdate={setData}
          onNavigate={navigate}
          onToast={showToast}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-bold shadow-xl transition ${
            toast.tone === 'error'
              ? 'bg-red-600 text-white'
              : 'bg-navy-900 text-white'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-gold-400" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}
    </Layout>
  );
}
export default App;
