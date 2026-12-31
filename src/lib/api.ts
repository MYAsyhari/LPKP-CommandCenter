import type { ActiveUser, BootstrapPayload } from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.error) msg = err.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json();
}

export function fetchBootstrap(): Promise<BootstrapPayload> {
  return request<BootstrapPayload>('/api/bootstrap');
}

export function updateClass(
  id: string,
  patch: Record<string, unknown>,
  user: ActiveUser
): Promise<{ item: unknown; payload: BootstrapPayload }> {
  return request(`/api/classes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...patch, actor: user.name, role: user.role }),
  });
}

export function addClass(
  data: Record<string, unknown>,
  user: ActiveUser
): Promise<{ item: unknown; payload: BootstrapPayload }> {
  return request('/api/classes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, actor: user.name, role: user.role }),
  });
}

export function deleteClass(
  id: string,
  user: ActiveUser
): Promise<{ payload: BootstrapPayload }> {
  return request(`/api/classes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ actor: user.name, role: user.role }),
  });
}

export function bulkAssignClasses(
  data: {
    ids: string[];
    lecturer?: string;
    room?: string;
    day?: string;
    timeSlot?: string;
    mergeGroup?: string;
  },
  user: ActiveUser
): Promise<{ updatedCount: number; payload: BootstrapPayload }> {
  return request('/api/classes/bulk-assign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, actor: user.name, role: user.role }),
  });
}

export function addLecturer(
  data: { name: string; homebase: string; courses: string[] },
  user: ActiveUser
): Promise<{ payload: BootstrapPayload }> {
  return request('/api/lecturers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, actor: user.name, role: user.role }),
  });
}

export function addRoom(
  data: { name: string; capacity: number; campus: string; notes: string },
  user: ActiveUser
): Promise<{ payload: BootstrapPayload }> {
  return request('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, actor: user.name, role: user.role }),
  });
}

export function updateSopStage(
  step: number,
  data: { status?: string; notes?: string },
  user: ActiveUser
): Promise<{ payload: BootstrapPayload }> {
  return request(`/api/sop/${step}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, actor: user.name, role: user.role }),
  });
}

export function uploadDocument(
  formData: FormData,
  user: ActiveUser
): Promise<{ payload: BootstrapPayload }> {
  formData.append('actor', user.name);
  formData.append('role', user.role);
  return request('/api/documents/upload', {
    method: 'POST',
    body: formData,
  });
}

export function toggleVerifyDocument(
  id: string,
  verified: boolean,
  user: ActiveUser
): Promise<{ payload: BootstrapPayload }> {
  return request(`/api/documents/${encodeURIComponent(id)}/verify`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verified, actor: user.name, role: user.role }),
  });
}

export function deleteDocument(
  id: string,
  user: ActiveUser
): Promise<{ payload: BootstrapPayload }> {
  return request(`/api/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ actor: user.name, role: user.role }),
  });
}

export function runAutoSchedule(
  data: { courseId: string; onlyEmpty: boolean; dryRun: boolean },
  user: ActiveUser
): Promise<{
  dryRun: boolean;
  count: number;
  proposals: Array<{
    id: string;
    courseShortName: string;
    prodi: string;
    className: string;
    day: string;
    timeSlot: string;
    room: string;
    lecturer: string;
  }>;
  payload?: BootstrapPayload;
}> {
  return request('/api/automations/auto-schedule', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, actor: user.name, role: user.role }),
  });
}

export function resetSeedData(user: ActiveUser): Promise<{ payload: BootstrapPayload }> {
  return request('/api/automations/reset-seed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ actor: user.name, role: user.role }),
  });
}

export function addModuleSlot(
  data: { name: string; phase: string; description: string; owner: string; features: string },
  user: ActiveUser
): Promise<{ payload: BootstrapPayload }> {
  return request('/api/modules', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, actor: user.name, role: user.role }),
  });
}

export function updateModuleStatus(
  id: string,
  status: 'active' | 'beta' | 'planned',
  user: ActiveUser
): Promise<{ payload: BootstrapPayload }> {
  return request(`/api/modules/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, actor: user.name, role: user.role }),
  });
}

export function updateDataSources(
  data: {
    spreadsheetUrl?: string;
    driveFolderUrl?: string;
    sopUrl?: string;
    activeSemester?: string;
  },
  user: ActiveUser
): Promise<{ ok: boolean; payload: BootstrapPayload }> {
  return request('/api/config', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, actor: user.name, role: user.role }),
  });
}

export function syncFromGoogleSheet(
  data: { spreadsheetUrl?: string; mode: 'merge' | 'replace' },
  user: ActiveUser
): Promise<{ ok: boolean; message: string; payload: BootstrapPayload }> {
  return request('/api/sync/gdrive-sheet', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, actor: user.name, role: user.role }),
  });
}
