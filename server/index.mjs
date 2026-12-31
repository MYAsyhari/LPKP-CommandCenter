import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');
import {
  cleanText,
  normalizeName,
  normalizeProdiKey,
  detectConflicts,
  computeLecturerSummary,
  computeDashboardStats,
  parseStudentCount,
  hoursOverlap,
  DAYS,
  ensureDir,
  readDb,
  writeDb,
} from './utils.mjs';
import {
  buildSeedDatabase,
  DEFAULT_DATA_SOURCES,
  DEFAULT_MODULES,
  extractGoogleSheetId,
  parseWorkbookMku,
} from './seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const SOURCE_DIR = path.join(DATA_DIR, 'source');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'lpkp-db.json');
const DIST_DIR = path.join(ROOT, 'dist');

ensureDir(DATA_DIR);
ensureDir(UPLOADS_DIR);

if (!fs.existsSync(DB_PATH)) {
  const initialDb = buildSeedDatabase();
  writeDb(DB_PATH, initialDb);
  console.log(`[LPKP] Initialized database with ${initialDb.mkuClasses.length} MKU classes.`);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Static assets
app.use('/source', express.static(SOURCE_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

function addLog(db, actor, role, action, target, detail) {
  db.activityLog = db.activityLog || [];
  db.activityLog.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actor: actor || 'Admin LPKP',
    role: role || 'Admin LPKP',
    action,
    target,
    detail,
    timestamp: new Date().toISOString(),
  });
  if (db.activityLog.length > 150) db.activityLog = db.activityLog.slice(0, 150);
}

function updateClassStatus(cls) {
  const hasLec = Boolean(cleanText(cls.lecturer));
  const hasRoom = Boolean(cleanText(cls.room));
  const hasSched = Boolean(cleanText(cls.day) && cleanText(cls.timeSlot));
  if (hasLec && hasRoom && hasSched) cls.status = 'Terjadwal';
  else if (hasLec || hasRoom || cleanText(cls.day) || cleanText(cls.timeSlot)) cls.status = 'Sebagian';
  else cls.status = 'Menunggu Pembagian';
}

function computeProdiAudit(db) {
  const docs = (db.documents || []).filter(d => d.category === 'permohonan_prodi');
  const classes = db.mkuClasses || [];

  const map = new Map();

  for (const c of classes) {
    const key = normalizeProdiKey(c.prodi);
    if (!map.has(key)) {
      map.set(key, {
        key,
        prodi: c.prodi,
        faculty: c.faculty,
        classCount: 0,
        courses: new Set(),
        documents: [],
      });
    }
    const row = map.get(key);
    row.classCount += 1;
    row.courses.add(c.courseShortName);
  }

  for (const d of docs) {
    const key = normalizeProdiKey(d.prodi);
    if (!map.has(key)) {
      map.set(key, {
        key,
        prodi: d.prodi,
        faculty: d.faculty,
        classCount: 0,
        courses: new Set(),
        documents: [],
      });
    }
    map.get(key).documents.push({
      id: d.id,
      title: d.title,
      url: d.url,
      driveUrl: d.driveUrl,
      source: d.source,
      uploadedAt: d.uploadedAt,
    });
  }

  return [...map.values()]
    .map(r => ({
      ...r,
      courses: [...r.courses],
      status:
        r.documents.length > 0 && r.classCount > 0
          ? 'lengkap'
          : r.documents.length > 0 && r.classCount === 0
            ? 'surat_belum_direkap'
            : 'belum_ada_surat',
    }))
    .sort((a, b) => a.faculty.localeCompare(b.faculty) || a.prodi.localeCompare(b.prodi));
}

function getFullPayload(db) {
  // Ensure newly added fields exist on older DB files seamlessly
  if (!db.dataSources) db.dataSources = { ...DEFAULT_DATA_SOURCES };
  // Migrate modules list to the 4 portal modules (MKU, RPL, Semester Antara, eLMA) if still old
  if (!db.modules || db.modules.some(m => m.id === 'kurikulum-obe')) {
    db.modules = DEFAULT_MODULES;
  }
  const conflicts = detectConflicts(db.mkuClasses);
  const lecturerSummary = computeLecturerSummary(db.mkuClasses, db.lecturers);
  const stats = computeDashboardStats(db);
  const prodiAudit = computeProdiAudit(db);
  return {
    meta: db.meta,
    dataSources: db.dataSources,
    lastSeededAt: db.lastSeededAt,
    modules: db.modules,
    mkuCourses: db.mkuCourses,
    mkuClasses: db.mkuClasses,
    lecturers: db.lecturers,
    rooms: db.rooms,
    timeSlots: db.timeSlots,
    documents: db.documents,
    sopStages: db.sopStages,
    sheetNotes: db.sheetNotes || [],
    activityLog: (db.activityLog || []).slice(0, 60),
    stats,
    conflicts,
    lecturerSummary,
    prodiAudit,
  };
}

// ---------- ROUTES ----------

app.get('/api/bootstrap', (_req, res) => {
  const db = readDb(DB_PATH);
  res.json(getFullPayload(db));
});

// Configurable Google Drive / Spreadsheet Source URLs
app.patch('/api/config', (req, res) => {
  const db = readDb(DB_PATH);
  if (!db.dataSources) db.dataSources = { ...DEFAULT_DATA_SOURCES };
  const { spreadsheetUrl, driveFolderUrl, sopUrl, activeSemester, actor, role } = req.body || {};

  if (spreadsheetUrl !== undefined) {
    const clean = cleanText(spreadsheetUrl);
    if (clean && !extractGoogleSheetId(clean)) {
      return res.status(400).json({ error: 'Format URL Google Sheets tidak valid. Gunakan link seperti https://docs.google.com/spreadsheets/d/...' });
    }
    db.dataSources.spreadsheetUrl = clean;
    const xlsxDoc = db.documents.find(d => d.id === 'doc-xlsx-mku');
    if (xlsxDoc) {
      xlsxDoc.driveUrl = clean;
      xlsxDoc.driveId = extractGoogleSheetId(clean);
    }
  }
  if (driveFolderUrl !== undefined) db.dataSources.driveFolderUrl = cleanText(driveFolderUrl);
  if (sopUrl !== undefined) {
    db.dataSources.sopUrl = cleanText(sopUrl);
    const sopDoc = db.documents.find(d => d.id === 'doc-sop-mku');
    if (sopDoc) sopDoc.driveUrl = cleanText(sopUrl);
  }
  if (activeSemester !== undefined && cleanText(activeSemester)) {
    db.dataSources.activeSemester = cleanText(activeSemester);
    db.meta.activeSemester = cleanText(activeSemester);
  }

  addLog(db, actor, role, 'UPDATE_CONFIG', 'Sumber Data GDrive', `Memperbarui konfigurasi URL spreadsheet / folder / semester (${db.meta.activeSemester}).`);
  writeDb(DB_PATH, db);
  res.json({ ok: true, payload: getFullPayload(db) });
});

// Live sync directly from the configured Google Sheets URL
app.post('/api/sync/gdrive-sheet', async (req, res) => {
  const db = readDb(DB_PATH);
  if (!db.dataSources) db.dataSources = { ...DEFAULT_DATA_SOURCES };
  const { spreadsheetUrl, mode = 'merge', actor, role } = req.body || {};
  const targetUrl = cleanText(spreadsheetUrl) || db.dataSources.spreadsheetUrl;
  const sheetId = extractGoogleSheetId(targetUrl);

  if (!sheetId) {
    return res.status(400).json({ error: 'URL Google Sheets tidak valid atau kosong.' });
  }

  const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;
  try {
    const resp = await fetch(exportUrl, { redirect: 'follow' });
    if (!resp.ok) {
      throw new Error(`Google Sheets mengembalikan HTTP ${resp.status}. Pastikan akses berbagi file disetel ke "Siapa saja yang memiliki link dapat melihat".`);
    }
    const contentType = resp.headers.get('content-type') || '';
    const arrayBuf = await resp.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (contentType.includes('text/html') || buffer.length < 2000) {
      throw new Error('File tidak dapat diunduh sebagai Excel. Pastikan spreadsheet dapat diakses lewat link atau tidak memerlukan login.');
    }

    const wb = XLSX.read(buffer, { type: 'buffer' });
    const parsed = parseWorkbookMku(wb, `GDrive (${sheetId.slice(0, 6)}…)`);
    if (parsed.mkuClasses.length === 0) {
      throw new Error('Spreadsheet berhasil diunduh, tetapi tidak ada sheet MKU yang cocok ditemukan.');
    }

    // Save local backup copy
    fs.writeFileSync(path.join(SOURCE_DIR, 'MKU-Data.xlsx'), buffer);

    if (mode === 'replace') {
      db.mkuClasses = parsed.mkuClasses;
    } else {
      // Preserve local calendar assignments (dosen, day, timeSlot, room, mergeGroup) for matching rows
      const existingMap = new Map(
        db.mkuClasses.map(c => [`${c.courseId}|${normalizeProdiKey(c.prodi)}|${cleanText(c.className).toLowerCase()}`, c])
      );
      db.mkuClasses = parsed.mkuClasses.map(nc => {
        const key = `${nc.courseId}|${normalizeProdiKey(nc.prodi)}|${cleanText(nc.className).toLowerCase()}`;
        const prev = existingMap.get(key);
        if (!prev) return nc;
        const merged = {
          ...nc,
          lecturer: prev.lecturer || nc.lecturer,
          day: prev.day || nc.day,
          timeSlot: prev.timeSlot || nc.timeSlot,
          room: prev.room || nc.room,
          mergeGroup: prev.mergeGroup || nc.mergeGroup,
          notes: prev.notes || nc.notes,
        };
        updateClassStatus(merged);
        return merged;
      });
    }

    db.mkuCourses = parsed.mkuCourses;
    db.sheetNotes = parsed.sheetNotes;
    // Merge lecturers without deleting manually added ones
    const lecKeys = new Set(db.lecturers.map(l => normalizeName(l.name)));
    for (const l of parsed.lecturers) {
      if (!lecKeys.has(normalizeName(l.name))) {
        db.lecturers.push(l);
        lecKeys.add(normalizeName(l.name));
      }
    }
    db.lecturers.sort((a, b) => a.name.localeCompare(b.name));

    db.dataSources.spreadsheetUrl = targetUrl;
    db.dataSources.lastSyncedAt = new Date().toISOString();
    db.dataSources.lastSyncStatus = 'ok';
    db.dataSources.lastSyncMessage = `Tersinkron (${mode === 'replace' ? 'timpa penuh' : 'gabung dengan jadwal kalender'}): ${parsed.mkuClasses.length} kelas dari ${parsed.mkuCourses.length} MKU.`;

    const xlsxDoc = db.documents.find(d => d.id === 'doc-xlsx-mku');
    if (xlsxDoc) {
      xlsxDoc.driveUrl = targetUrl;
      xlsxDoc.driveId = sheetId;
      xlsxDoc.sizeBytes = buffer.length;
      xlsxDoc.uploadedAt = db.dataSources.lastSyncedAt;
    }

    addLog(db, actor, role, 'SYNC_GDRIVE_LIVE', 'Google Sheets', db.dataSources.lastSyncMessage);
    writeDb(DB_PATH, db);
    res.json({ ok: true, message: db.dataSources.lastSyncMessage, payload: getFullPayload(db) });
  } catch (err) {
    db.dataSources.lastSyncStatus = 'error';
    db.dataSources.lastSyncMessage = err instanceof Error ? err.message : 'Gagal sinkronisasi.';
    writeDb(DB_PATH, db);
    res.status(502).json({ error: db.dataSources.lastSyncMessage });
  }
});

app.post('/api/classes', (req, res) => {
  const db = readDb(DB_PATH);
  const body = req.body || {};
  const course = db.mkuCourses.find(c => c.id === body.courseId);
  if (!course) return res.status(400).json({ error: 'Mata kuliah MKU tidak ditemukan.' });

  const newCls = {
    id: `${course.id}-${Date.now()}`,
    courseId: course.id,
    courseShortName: course.shortName,
    courseCode: cleanText(body.courseCode) || course.code,
    courseName: cleanText(body.courseName) || course.name,
    faculty: cleanText(body.faculty) || 'FKIP',
    prodi: cleanText(body.prodi) || '-',
    semester: cleanText(body.semester) || '2',
    sks: Number(body.sks) || 2,
    className: cleanText(body.className) || '2A',
    studentCountRaw: cleanText(body.studentCountRaw) || '-',
    day: cleanText(body.day),
    timeSlot: cleanText(body.timeSlot),
    lecturer: cleanText(body.lecturer),
    room: cleanText(body.room),
    notes: cleanText(body.notes),
    campus: cleanText(body.campus) || (cleanText(body.notes).toLowerCase().includes('ngawi') ? 'Kampus Ngawi' : 'Kampus 1 Madiun'),
    sessionType: cleanText(body.sessionType) || 'Kelas Pagi',
    mergeGroup: cleanText(body.mergeGroup),
    updatedAt: new Date().toISOString(),
    updatedBy: body.actor || 'Admin LPKP',
  };
  updateClassStatus(newCls);

  if (newCls.lecturer && !db.lecturers.some(l => normalizeName(l.name) === normalizeName(newCls.lecturer))) {
    db.lecturers.push({ id: `lec-${Date.now()}`, name: newCls.lecturer, homebase: '', courses: [course.shortName] });
  }

  db.mkuClasses.push(newCls);
  addLog(db, body.actor, body.role, 'ADD_CLASS', `${course.shortName} - ${newCls.prodi} ${newCls.className}`, `Menambahkan kelas baru (${newCls.semester}, ${newCls.sks} SKS).`);
  writeDb(DB_PATH, db);
  res.status(201).json({ item: newCls, payload: getFullPayload(db) });
});

app.patch('/api/classes/:id', (req, res) => {
  const db = readDb(DB_PATH);
  const idx = db.mkuClasses.findIndex(c => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Kelas tidak ditemukan.' });

  const body = req.body || {};
  const cls = db.mkuClasses[idx];
  const allowed = [
    'faculty', 'prodi', 'courseCode', 'courseName', 'semester', 'sks',
    'className', 'studentCountRaw', 'day', 'timeSlot', 'lecturer', 'room',
    'notes', 'campus', 'sessionType', 'mergeGroup',
  ];

  const changed = [];
  for (const key of allowed) {
    if (body[key] !== undefined && String(body[key]) !== String(cls[key] ?? '')) {
      changed.push(`${key}: "${cls[key] || '-'}" → "${body[key] || '-'}"`);
      cls[key] = key === 'sks' ? Number(body[key]) || 2 : cleanText(body[key]);
    }
  }
  cls.updatedAt = new Date().toISOString();
  cls.updatedBy = body.actor || 'Admin LPKP';
  updateClassStatus(cls);

  if (cls.lecturer && !db.lecturers.some(l => normalizeName(l.name) === normalizeName(cls.lecturer))) {
    db.lecturers.push({ id: `lec-${Date.now()}`, name: cls.lecturer, homebase: '', courses: [cls.courseShortName] });
  }

  if (changed.length > 0) {
    addLog(db, body.actor, body.role, 'UPDATE_CLASS', `${cls.courseShortName} · ${cls.prodi} ${cls.className}`, changed.slice(0, 3).join('; '));
  }
  writeDb(DB_PATH, db);
  res.json({ item: cls, payload: getFullPayload(db) });
});

app.post('/api/classes/bulk-assign', (req, res) => {
  const db = readDb(DB_PATH);
  const { ids = [], lecturer, room, day, timeSlot, mergeGroup, actor, role } = req.body || {};
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Pilih minimal 1 kelas terlebih dahulu.' });
  }

  let updatedCount = 0;
  for (const cls of db.mkuClasses) {
    if (!ids.includes(cls.id)) continue;
    if (lecturer !== undefined && lecturer !== '__KEEP__') cls.lecturer = cleanText(lecturer);
    if (room !== undefined && room !== '__KEEP__') cls.room = cleanText(room);
    if (day !== undefined && day !== '__KEEP__') cls.day = cleanText(day);
    if (timeSlot !== undefined && timeSlot !== '__KEEP__') cls.timeSlot = cleanText(timeSlot);
    if (mergeGroup !== undefined && mergeGroup !== '__KEEP__') cls.mergeGroup = cleanText(mergeGroup);
    cls.updatedAt = new Date().toISOString();
    cls.updatedBy = actor || 'Admin LPKP';
    updateClassStatus(cls);
    updatedCount += 1;
  }

  addLog(db, actor, role, 'BULK_ASSIGN', `${updatedCount} kelas MKU`, `Assign massal: Dosen=${lecturer !== '__KEEP__' ? lecturer || '-' : 'tetap'}, Ruang=${room !== '__KEEP__' ? room || '-' : 'tetap'}, Hari=${day !== '__KEEP__' ? day || '-' : 'tetap'}, Jam=${timeSlot !== '__KEEP__' ? timeSlot || '-' : 'tetap'}.`);
  writeDb(DB_PATH, db);
  res.json({ updatedCount, payload: getFullPayload(db) });
});

app.delete('/api/classes/:id', (req, res) => {
  const db = readDb(DB_PATH);
  const idx = db.mkuClasses.findIndex(c => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
  const removed = db.mkuClasses.splice(idx, 1)[0];
  addLog(db, req.body?.actor || 'Admin LPKP', req.body?.role || 'Admin LPKP', 'DELETE_CLASS', `${removed.courseShortName} · ${removed.prodi} ${removed.className}`, 'Menghapus kelas dari daftar sebaran MKU.');
  writeDb(DB_PATH, db);
  res.json({ removed, payload: getFullPayload(db) });
});

app.post('/api/lecturers', (req, res) => {
  const db = readDb(DB_PATH);
  const { name, homebase, courses = [], actor, role } = req.body || {};
  if (!cleanText(name)) return res.status(400).json({ error: 'Nama dosen wajib diisi.' });
  if (db.lecturers.some(l => normalizeName(l.name) === normalizeName(name))) {
    return res.status(409).json({ error: 'Dosen sudah terdaftar.' });
  }
  const lec = { id: `lec-${Date.now()}`, name: cleanText(name), homebase: cleanText(homebase), courses: Array.isArray(courses) ? courses : [] };
  db.lecturers.push(lec);
  db.lecturers.sort((a, b) => a.name.localeCompare(b.name));
  addLog(db, actor, role, 'ADD_LECTURER', lec.name, `Homebase: ${lec.homebase || '-'}`);
  writeDb(DB_PATH, db);
  res.status(201).json({ item: lec, payload: getFullPayload(db) });
});

app.post('/api/rooms', (req, res) => {
  const db = readDb(DB_PATH);
  const { name, capacity, campus, notes, actor, role } = req.body || {};
  if (!cleanText(name)) return res.status(400).json({ error: 'Nama ruang wajib diisi.' });
  const room = {
    id: `room-${Date.now()}`,
    name: cleanText(name),
    capacity: Number(capacity) || 40,
    campus: cleanText(campus) || 'Kampus 1 Madiun',
    notes: cleanText(notes),
    policyDays: {},
  };
  db.rooms.push(room);
  addLog(db, actor, role, 'ADD_ROOM', room.name, `Kapasitas ${room.capacity} mhs (${room.campus}).`);
  writeDb(DB_PATH, db);
  res.status(201).json({ item: room, payload: getFullPayload(db) });
});

app.patch('/api/sop/:step', (req, res) => {
  const db = readDb(DB_PATH);
  const stepNum = Number(req.params.step);
  const stage = db.sopStages.find(s => s.step === stepNum);
  if (!stage) return res.status(404).json({ error: 'Tahap SOP tidak ditemukan.' });
  const { status, notes, actor, role } = req.body || {};
  if (status) stage.status = status;
  if (notes !== undefined) stage.notes = cleanText(notes);
  stage.updatedAt = new Date().toISOString();
  stage.updatedBy = actor || 'Admin LPKP';
  addLog(db, actor, role, 'UPDATE_SOP', `Tahap ${stepNum}: ${stage.title}`, `Status diubah menjadi "${stage.status}".`);
  writeDb(DB_PATH, db);
  res.json({ item: stage, payload: getFullPayload(db) });
});

app.post('/api/documents/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'File wajib diunggah.' });
  const db = readDb(DB_PATH);
  const { title, category, faculty, prodi, semester, notes, actor, role } = req.body || {};
  const doc = {
    id: `doc-up-${Date.now()}`,
    title: cleanText(title) || req.file.originalname,
    fileName: req.file.originalname,
    category: cleanText(category) || 'permohonan_prodi',
    faculty: cleanText(faculty) || 'FKIP',
    prodi: cleanText(prodi) || 'Umum',
    semester: cleanText(semester) || db.meta.activeSemester,
    source: 'upload',
    url: `/uploads/${req.file.filename}`,
    sizeBytes: req.file.size,
    uploadedBy: cleanText(actor) || 'Operator Prodi',
    uploadedAt: new Date().toISOString(),
    verified: category === 'sop',
    notes: cleanText(notes) || 'Diunggah melalui LPKP Data Center.',
  };
  db.documents.unshift(doc);
  addLog(db, actor, role, 'UPLOAD_DOC', doc.title, `${doc.faculty} / ${doc.prodi} (${Math.round(doc.sizeBytes / 1024)} KB).`);
  writeDb(DB_PATH, db);
  res.status(201).json({ item: doc, payload: getFullPayload(db) });
});

app.patch('/api/documents/:id/verify', (req, res) => {
  const db = readDb(DB_PATH);
  const doc = db.documents.find(d => d.id === req.params.id);
  if (!doc) return res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
  doc.verified = req.body?.verified !== undefined ? Boolean(req.body.verified) : !doc.verified;
  addLog(db, req.body?.actor, req.body?.role, 'VERIFY_DOC', doc.title, `Status verifikasi: ${doc.verified ? 'Terverifikasi' : 'Menunggu'}.`);
  writeDb(DB_PATH, db);
  res.json({ item: doc, payload: getFullPayload(db) });
});

app.delete('/api/documents/:id', (req, res) => {
  const db = readDb(DB_PATH);
  const idx = db.documents.findIndex(d => d.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
  const doc = db.documents[idx];
  if (doc.source === 'local') {
    return res.status(400).json({ error: 'Dokumen master sistem tidak dapat dihapus.' });
  }
  if (doc.source === 'upload' && doc.url.startsWith('/uploads/')) {
    const filePath = path.join(UPLOADS_DIR, path.basename(doc.url));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  db.documents.splice(idx, 1);
  addLog(db, req.body?.actor, req.body?.role, 'DELETE_DOC', doc.title, 'Dokumen dihapus dari Data Center.');
  writeDb(DB_PATH, db);
  res.json({ removed: doc, payload: getFullPayload(db) });
});

app.post('/api/automations/auto-schedule', (req, res) => {
  const db = readDb(DB_PATH);
  const { courseId = 'all', onlyEmpty = true, dryRun = false, actor, role } = req.body || {};

  const targetClasses = db.mkuClasses.filter(c => {
    if (courseId !== 'all' && c.courseId !== courseId) return false;
    if (onlyEmpty && c.room && c.day && c.timeSlot) return false;
    return true;
  });

  // Track occupied slots
  const working = db.mkuClasses.map(c => ({ ...c }));
  const slotMorning = ['1-2', '3-4', '5-6', '7-8', '9-10'];
  const slotAfternoon = ['10-11', '11-12', '12-13'];

  const proposals = [];

  for (const target of targetClasses) {
    const cls = working.find(w => w.id === target.id);
    if (!cls) continue;
    const course = db.mkuCourses.find(co => co.id === cls.courseId);
    const isNgawi = cls.campus === 'Kampus Ngawi' || cleanText(cls.notes).toLowerCase().includes('ngawi');
    const isSore = cls.sessionType === 'Kelas Sore' || cleanText(cls.notes).toLowerCase().includes('sore');
    const studentCount = parseStudentCount(cls.studentCountRaw);

    // Order candidate rooms by campus & capacity fit
    const candidateRooms = isNgawi
      ? db.rooms.filter(r => r.campus === 'Kampus Ngawi')
      : db.rooms.filter(r => r.campus !== 'Kampus Ngawi').sort((a, b) => {
          const aPolicy = a.policyDays?.[cls.courseShortName] ? -1 : 0;
          const bPolicy = b.policyDays?.[cls.courseShortName] ? -1 : 0;
          if (aPolicy !== bPolicy) return aPolicy - bPolicy;
          const aFit = Math.abs(a.capacity - Math.max(studentCount, 30));
          const bFit = Math.abs(b.capacity - Math.max(studentCount, 30));
          return aFit - bFit;
        });

    const preferredDay = isNgawi ? 'Rabu' : course?.defaultDay || 'Senin';
    const dayOrder = isNgawi ? ['Rabu'] : [preferredDay, ...DAYS.filter(d => d !== preferredDay)];
    const timeOrder = isSore ? [...slotAfternoon, ...slotMorning] : [...slotMorning, ...slotAfternoon];

    let picked = null;
    for (const day of dayOrder) {
      for (const room of candidateRooms) {
        for (const slot of timeOrder) {
          const roomClash = working.some(o => o.id !== cls.id && !(o.mergeGroup && cls.mergeGroup && o.mergeGroup === cls.mergeGroup) && o.day === day && o.room === room.name && hoursOverlap(o.timeSlot, slot));
          if (roomClash) continue;
          const lecClash = cls.lecturer && working.some(o => o.id !== cls.id && !(o.mergeGroup && cls.mergeGroup && o.mergeGroup === cls.mergeGroup) && o.day === day && normalizeName(o.lecturer) === normalizeName(cls.lecturer) && hoursOverlap(o.timeSlot, slot));
          if (lecClash) continue;
          picked = { day, room: room.name, timeSlot: slot };
          break;
        }
        if (picked) break;
      }
      if (picked) break;
    }

    if (picked) {
      cls.day = cls.day && onlyEmpty ? cls.day : picked.day;
      cls.room = cls.room && onlyEmpty ? cls.room : picked.room;
      cls.timeSlot = cls.timeSlot && onlyEmpty ? cls.timeSlot : picked.timeSlot;
      updateClassStatus(cls);
      proposals.push({
        id: cls.id,
        courseShortName: cls.courseShortName,
        prodi: cls.prodi,
        className: cls.className,
        day: cls.day,
        timeSlot: cls.timeSlot,
        room: cls.room,
        lecturer: cls.lecturer || '-',
      });
    }
  }

  if (!dryRun && proposals.length > 0) {
    for (const p of proposals) {
      const target = db.mkuClasses.find(c => c.id === p.id);
      if (target) {
        target.day = p.day;
        target.timeSlot = p.timeSlot;
        target.room = p.room;
        target.updatedAt = new Date().toISOString();
        target.updatedBy = `Auto-Scheduler (${actor || 'Admin LPKP'})`;
        updateClassStatus(target);
      }
    }
    addLog(db, actor, role, 'AUTO_SCHEDULE', courseId === 'all' ? 'Semua MKU' : courseId.toUpperCase(), `Menjadwalkan otomatis ${proposals.length} kelas tanpa bentrok ruang/dosen.`);
    writeDb(DB_PATH, db);
  }

  res.json({ dryRun, count: proposals.length, proposals, payload: dryRun ? undefined : getFullPayload(db) });
});

app.get('/api/automations/export-xlsx', (_req, res) => {
  const db = readDb(DB_PATH);
  const wb = XLSX.utils.book_new();

  // Sheet 1: Rekapitulasi Dosen (auto-calculated!)
  const lecSummary = computeLecturerSummary(db.mkuClasses, db.lecturers);
  const rekapRows = [
    ['Nama Dosen', 'Homebase', 'Jumlah Kelas', 'Jumlah SKS', 'MKU yang Diampu', 'Crosscheck Jadwal'],
    ...lecSummary.map(l => [
      l.name,
      l.homebase,
      l.totalClasses,
      l.totalSks,
      l.courses.join(', ') || '-',
      l.conflicts > 0 ? `BENTROK (${l.conflicts})` : l.totalClasses > 0 ? 'Aman' : 'Belum dapat kelas',
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rekapRows), 'Rekapitulasi');

  // Sheet 2: Master Jadwal Ruang
  const ruangRows = [
    ['Hari', 'Jam', 'Ruang', 'Mata Kuliah', 'Kode MK', 'Fakultas', 'Program Studi', 'Kelas', 'Mhs', 'Dosen Pengampu', 'Keterangan'],
    ...db.mkuClasses
      .filter(c => c.day || c.room || c.timeSlot)
      .sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || (a.timeSlot || '').localeCompare(b.timeSlot || '') || (a.room || '').localeCompare(b.room || ''))
      .map(c => [c.day, c.timeSlot, c.room, c.courseName, c.courseCode, c.faculty, c.prodi, c.className, c.studentCountRaw, c.lecturer, c.notes]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ruangRows), 'Jadwal Ruang');

  // Per-MKU course sheets
  for (const course of db.mkuCourses) {
    const list = db.mkuClasses.filter(c => c.courseId === course.id);
    const rows = [
      [`Dosen Koordinator : ${course.coordinator}`],
      [],
      ['No', 'Fakultas', 'Program Studi', 'Kode Mata Kuliah', 'Nama Mata Kuliah', 'Semester', 'SKS', 'Kelas', 'Jumlah Mhs/Kelas', 'Jadwal Mengajar', 'Jam Mengajar', 'Dosen Pengampu', 'Keterangan', 'Ruang', 'Status'],
      ...list.map((c, idx) => [
        idx + 1, c.faculty, c.prodi, c.courseCode, c.courseName, c.semester, c.sks,
        c.className, c.studentCountRaw, c.day, c.timeSlot, c.lecturer, c.notes, c.room, c.status,
      ]),
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), course.sheetName.slice(0, 31));
  }

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="Rekap-MKU-LPKP-UNIPMA-Genap-2026-2027.xlsx"`);
  res.send(buffer);
});

app.post('/api/automations/reset-seed', (req, res) => {
  const db = buildSeedDatabase();
  addLog(db, req.body?.actor || 'Admin LPKP', req.body?.role || 'Admin LPKP', 'RESET_SEED', 'MKU-Data.xlsx', 'Memuat ulang data master dari file sumber Excel & index Google Drive.');
  writeDb(DB_PATH, db);
  res.json({ ok: true, payload: getFullPayload(db) });
});

app.post('/api/modules', (req, res) => {
  const db = readDb(DB_PATH);
  const { name, phase, description, owner, features = [], actor, role } = req.body || {};
  if (!cleanText(name)) return res.status(400).json({ error: 'Nama modul wajib diisi.' });
  const mod = {
    id: cleanText(name).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    code: `MOD-${String(db.modules.length + 1).padStart(2, '0')}`,
    name: cleanText(name),
    phase: cleanText(phase) || `Tahap ${db.modules.length + 1}`,
    status: 'planned',
    description: cleanText(description) || 'Modul tambahan LPKP Command Center.',
    owner: cleanText(owner) || 'LPKP UNIPMA',
    features: Array.isArray(features) ? features : cleanText(features).split(',').map(s => s.trim()).filter(Boolean),
  };
  db.modules.push(mod);
  addLog(db, actor, role, 'ADD_MODULE', mod.name, `Menambahkan slot modul baru (${mod.code} · ${mod.phase}).`);
  writeDb(DB_PATH, db);
  res.status(201).json({ item: mod, payload: getFullPayload(db) });
});

app.patch('/api/modules/:id', (req, res) => {
  const db = readDb(DB_PATH);
  const mod = db.modules.find(m => m.id === req.params.id);
  if (!mod) return res.status(404).json({ error: 'Modul tidak ditemukan.' });
  if (req.body?.status) mod.status = req.body.status;
  addLog(db, req.body?.actor, req.body?.role, 'UPDATE_MODULE', mod.name, `Status modul diubah ke "${mod.status}".`);
  writeDb(DB_PATH, db);
  res.json({ item: mod, payload: getFullPayload(db) });
});

// Production SPA fallback
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/source')) {
      return next();
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, () => {
  console.log(`[LPKP Command Center API] Listening on http://localhost:${PORT}`);
});
