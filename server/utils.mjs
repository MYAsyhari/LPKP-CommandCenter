import fs from 'node:fs';
import path from 'node:path';

export const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const DEFAULT_TIME_SLOTS = [
  { code: '1-2', label: '07.30–08.20', startHour: 1, endHour: 2, session: 'Pagi' },
  { code: '2-3', label: '08.20–09.10', startHour: 2, endHour: 3, session: 'Pagi' },
  { code: '3-4', label: '09.10–10.00', startHour: 3, endHour: 4, session: 'Pagi' },
  { code: '4-5', label: '10.00–10.50', startHour: 4, endHour: 5, session: 'Pagi' },
  { code: '5-6', label: '10.50–11.40', startHour: 5, endHour: 6, session: 'Pagi' },
  { code: '6-7', label: '11.40–12.30', startHour: 6, endHour: 7, session: 'Siang' },
  { code: '7-8', label: '13.00–13.50', startHour: 7, endHour: 8, session: 'Siang' },
  { code: '8-9', label: '13.50–14.40', startHour: 8, endHour: 9, session: 'Siang' },
  { code: '9-10', label: '14.40–15.30', startHour: 9, endHour: 10, session: 'Siang' },
  { code: '10-11', label: '16.00–17.40', startHour: 10, endHour: 11, session: 'Sore' },
  { code: '11-12', label: '17.40–19.00', startHour: 11, endHour: 12, session: 'Sore' },
  { code: '12-13', label: '19.00–20.40', startHour: 12, endHour: 13, session: 'Sore' },
];

export const OFFICIAL_INFO = {
  institution: 'Universitas PGRI Madiun (UNIPMA)',
  unit: 'Lembaga Pengembangan Kurikulum dan Pembelajaran (LPKP)',
  sopCode: '06.SOP.LPKP',
  sopDate: '15 Agustus 2026',
  sopRevision: '-',
  activeSemester: 'Genap 2026/2027',
  officials: [
    { role: 'Dirumuskan oleh', name: 'Dr. Liya Atika Anggrasari, M.Pd.', title: 'Kepala LPKP' },
    { role: 'Diperiksa oleh', name: 'Dr. Wasilatul Murtafiah, S.Pd., M.Pd.', title: 'Kepala LPM' },
    { role: 'Disetujui oleh', name: 'Prof. Marheny Lukitasari', title: 'Wakil Rektor 1' },
    { role: 'Ditetapkan oleh', name: 'Dr. Supri Wahyudi Utomo, M.Pd.', title: 'Rektor' },
    { role: 'Dikendalikan oleh', name: 'Moch Yusuf Asyhari, M.Kom.', title: 'Wakil Kepala LPKP' },
  ],
};

export function cleanText(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizeName(name) {
  return cleanText(name)
    .toLowerCase()
    .replace(/[.,]/g, '')
    .replace(/\s+/g, ' ');
}

export function parseHourRange(jamStr) {
  const s = cleanText(jamStr).replace(/[–—]/g, '-');
  const m = s.match(/(\d{1,2})\s*-\s*(\d{1,2})/);
  if (!m) return null;
  const start = parseInt(m[1], 10);
  const end = parseInt(m[2], 10);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return { start, end };
}

export function hoursOverlap(a, b) {
  const ra = parseHourRange(a);
  const rb = parseHourRange(b);
  if (!ra || !rb) return false;
  // Adjacent blocks like 1-2 and 2-3 share a boundary in UNIPMA's slot notation
  // (e.g., 1-2 = 07.30-08.20, 2-3 = 08.20-09.10), so overlap is strict interior overlap
  if (ra.end === ra.start + 1 && rb.end === rb.start + 1) {
    return ra.start === rb.start;
  }
  return Math.max(ra.start, rb.start) < Math.min(ra.end, rb.end);
}

export function parseStudentCount(raw) {
  const s = cleanText(raw);
  if (!s) return 0;
  const m = s.match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

export function normalizeProdiKey(name) {
  const s = cleanText(name).toLowerCase()
    .replace(/\bpendidikan\b/g, 'pend')
    .replace(/\bprogram studi\b|\bprodi\b/g, '')
    .replace(/\bs1\b|\bd3\b/g, '')
    .replace(/[^a-z0-9]/g, '');
  if (s === 'pbi' || s === 'pendbahasainggris') return 'pbi';
  if (s === 'pbsi' || s === 'pendbahasaindonesia' || s === 'pendbahasasastraindonesia') return 'pbsi';
  if (s === 'bk' || s === 'bimbingankonseling' || s === 'bimbingandankonseling') return 'bk';
  if (s === 'ikor' || s === 'ilmukeolahragaan') return 'ikor';
  if (s === 'pte' || s === 'pendteknikelektro') return 'pte';
  if (s === 'pgpaud' || s === 'paud') return 'pgpaud';
  if (s === 'manajemenpajak' || s === 'pajak') return 'manajemenpajak';
  if (s === 'ppkn') return 'ppkn';
  if (s === 'pgsd') return 'pgsd';
  return s;
}

export function detectConflicts(classes) {
  const conflicts = [];
  const active = classes.filter(c => c.day && c.timeSlot);

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (cleanText(a.day).toLowerCase() !== cleanText(b.day).toLowerCase()) continue;
      if (!hoursOverlap(a.timeSlot, b.timeSlot)) continue;

      // Same mergeGroup means intentional combined class (kelas gabung) -> NOT a conflict!
      if (a.mergeGroup && b.mergeGroup && a.mergeGroup === b.mergeGroup) continue;

      // Lecturer conflict
      if (a.lecturer && b.lecturer && normalizeName(a.lecturer) === normalizeName(b.lecturer)) {
        conflicts.push({
          id: `lec-${a.id}-${b.id}`,
          type: 'lecturer',
          severity: 'high',
          day: a.day,
          timeSlot: `${a.timeSlot} / ${b.timeSlot}`,
          resource: a.lecturer,
          classIds: [a.id, b.id],
          message: `Bentrok dosen: ${a.lecturer} dijadwalkan di ${a.prodi} (${a.className}) dan ${b.prodi} (${b.className}) pada ${a.day} jam ${a.timeSlot}.`,
        });
      }

      // Room conflict
      if (a.room && b.room && cleanText(a.room).toLowerCase() === cleanText(b.room).toLowerCase()) {
        conflicts.push({
          id: `room-${a.id}-${b.id}`,
          type: 'room',
          severity: 'high',
          day: a.day,
          timeSlot: `${a.timeSlot} / ${b.timeSlot}`,
          resource: a.room,
          classIds: [a.id, b.id],
          message: `Bentrok ruang: ${a.room} dipakai bersamaan oleh ${a.courseName} (${a.prodi} ${a.className}) dan ${b.courseName} (${b.prodi} ${b.className}) pada ${a.day} jam ${a.timeSlot}.`,
        });
      }
    }
  }
  return conflicts;
}

export function computeLecturerSummary(classes, lecturers) {
  const map = new Map();

  for (const l of lecturers) {
    const key = normalizeName(l.name);
    if (!key) continue;
    map.set(key, {
      id: l.id,
      name: l.name,
      homebase: l.homebase || '-',
      preferredCourses: new Set(l.courses || []),
      totalClasses: 0,
      totalSks: 0,
      courses: new Set(),
      schedules: [],
      conflicts: 0,
    });
  }

  for (const c of classes) {
    const lecName = cleanText(c.lecturer);
    if (!lecName) continue;
    const key = normalizeName(lecName);
    if (!map.has(key)) {
      map.set(key, {
        id: `lec-auto-${key.slice(0, 12)}`,
        name: lecName,
        homebase: '-',
        preferredCourses: new Set([c.courseShortName]),
        totalClasses: 0,
        totalSks: 0,
        courses: new Set(),
        schedules: [],
        conflicts: 0,
      });
    }
    const entry = map.get(key);
    entry.totalClasses += 1;
    entry.totalSks += Number(c.sks) || 2;
    entry.courses.add(c.courseShortName);
    entry.preferredCourses.add(c.courseShortName);
    if (c.day && c.timeSlot) {
      entry.schedules.push({
        classId: c.id,
        day: c.day,
        timeSlot: c.timeSlot,
        room: c.room || '-',
        prodi: c.prodi,
        className: c.className,
        courseShortName: c.courseShortName,
        mergeGroup: c.mergeGroup || null,
      });
    }
  }

  const allConflicts = detectConflicts(classes).filter(cf => cf.type === 'lecturer');
  for (const cf of allConflicts) {
    const key = normalizeName(cf.resource);
    if (map.has(key)) map.get(key).conflicts += 1;
  }

  return [...map.values()]
    .map(entry => ({
      ...entry,
      preferredCourses: [...entry.preferredCourses],
      courses: [...entry.courses],
    }))
    .sort((a, b) => b.totalSks - a.totalSks || a.name.localeCompare(b.name));
}

export function computeDashboardStats(db) {
  const classes = db.mkuClasses || [];
  const conflicts = detectConflicts(classes);
  const lecturerSummary = computeLecturerSummary(classes, db.lecturers || []);
  const totalClasses = classes.length;
  const assignedLecturer = classes.filter(c => cleanText(c.lecturer)).length;
  const assignedRoom = classes.filter(c => cleanText(c.room)).length;
  const assignedSchedule = classes.filter(c => cleanText(c.day) && cleanText(c.timeSlot)).length;
  const fullyScheduled = classes.filter(c => cleanText(c.lecturer) && cleanText(c.room) && cleanText(c.day) && cleanText(c.timeSlot)).length;
  const totalStudents = classes.reduce((sum, c) => sum + (parseStudentCount(c.studentCountRaw) || 0), 0);

  const byCourse = (db.mkuCourses || []).map(course => {
    const list = classes.filter(c => c.courseId === course.id);
    const lecDone = list.filter(c => cleanText(c.lecturer)).length;
    const roomDone = list.filter(c => cleanText(c.room)).length;
    const schedDone = list.filter(c => cleanText(c.day) && cleanText(c.timeSlot)).length;
    const fullDone = list.filter(c => cleanText(c.lecturer) && cleanText(c.room) && cleanText(c.day) && cleanText(c.timeSlot)).length;
    return {
      ...course,
      totalClasses: list.length,
      assignedLecturer: lecDone,
      assignedRoom: roomDone,
      assignedSchedule: schedDone,
      fullyScheduled: fullDone,
      totalStudents: list.reduce((s, c) => s + parseStudentCount(c.studentCountRaw), 0),
      completionPct: list.length ? Math.round(((lecDone + roomDone + schedDone) / (list.length * 3)) * 100) : 0,
    };
  });

  const byFacultyMap = new Map();
  for (const c of classes) {
    const fac = c.faculty || 'Lainnya';
    if (!byFacultyMap.has(fac)) {
      byFacultyMap.set(fac, { faculty: fac, totalClasses: 0, fullyScheduled: 0, assignedLecturer: 0, docsCount: 0 });
    }
    const f = byFacultyMap.get(fac);
    f.totalClasses += 1;
    if (cleanText(c.lecturer)) f.assignedLecturer += 1;
    if (cleanText(c.lecturer) && cleanText(c.room) && cleanText(c.day) && cleanText(c.timeSlot)) f.fullyScheduled += 1;
  }
  for (const doc of db.documents || []) {
    if (doc.category === 'permohonan_prodi' && doc.faculty) {
      if (!byFacultyMap.has(doc.faculty)) {
        byFacultyMap.set(doc.faculty, { faculty: doc.faculty, totalClasses: 0, fullyScheduled: 0, assignedLecturer: 0, docsCount: 0 });
      }
      byFacultyMap.get(doc.faculty).docsCount += 1;
    }
  }

  return {
    totalClasses,
    assignedLecturer,
    assignedRoom,
    assignedSchedule,
    fullyScheduled,
    totalStudents,
    totalLecturers: lecturerSummary.length,
    activeLecturers: lecturerSummary.filter(l => l.totalClasses > 0).length,
    totalRooms: (db.rooms || []).length,
    totalDocuments: (db.documents || []).length,
    conflictsCount: conflicts.length,
    completionPct: totalClasses ? Math.round(((assignedLecturer + assignedRoom + assignedSchedule) / (totalClasses * 3)) * 100) : 0,
    byCourse,
    byFaculty: [...byFacultyMap.values()].sort((a, b) => a.faculty.localeCompare(b.faculty)),
    sopCompleted: (db.sopStages || []).filter(s => s.status === 'done').length,
    sopTotal: (db.sopStages || []).length,
  };
}

export function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

export function readDb(dbPath) {
  return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
}

export function writeDb(dbPath, db) {
  ensureDir(path.dirname(dbPath));
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
}
