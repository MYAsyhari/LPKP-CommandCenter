import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');
import {
  cleanText,
  normalizeName,
  DEFAULT_TIME_SLOTS,
  OFFICIAL_INFO,
  ensureDir,
  writeDb,
} from './utils.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SOURCE_XLSX = path.join(ROOT, 'data', 'source', 'MKU-Data.xlsx');
const DRIVE_TREE_JSON = path.join(ROOT, 'data', 'source', 'drive-tree.json');
const DB_PATH = path.join(ROOT, 'data', 'lpkp-db.json');

export const DEFAULT_DATA_SOURCES = {
  spreadsheetUrl:
    'https://docs.google.com/spreadsheets/d/1Q2Qr6o-AB5QX1h3bo6SKxm9QPmLVnr9A/edit?usp=sharing&ouid=117922203210166364803&rtpof=true&sd=true',
  driveFolderUrl:
    'https://drive.google.com/drive/folders/1Cm9LdUw6AChZu8GJm6XaI_2O_tGGZCOX?usp=sharing',
  sopUrl:
    'https://drive.google.com/file/d/1_7qpYDwzecr5t7p5XnN-zzXxJ4HsxSoI/view',
  activeSemester: 'Genap 2026/2027',
  lastSyncedAt: '2026-12-30T09:00:00.000Z',
  lastSyncStatus: 'ok',
  lastSyncMessage: 'Tersinkron dari MKU-Data.xlsx (14 sheet).',
};

const COURSE_SHEETS = [
  { sheet: 'Pend. Agama Islam', id: 'pai', shortName: 'Agama Islam', name: 'Pendidikan Agama Islam', color: '#1F6E4E', defaultDay: 'Senin', codeDefault: 'UNV-1001' },
  { sheet: 'Non Agama Islam', id: 'non-pai', shortName: 'Non-Agama Islam', name: 'Pendidikan Agama Non-Islam', color: '#1D6B7E', defaultDay: 'Sabtu', codeDefault: 'UNV-1002/1003' },
  { sheet: 'Kewirausahaan', id: 'kwu', shortName: 'Kewirausahaan', name: 'Kewirausahaan', color: '#245494', defaultDay: 'Selasa', codeDefault: 'UNV-1013' },
  { sheet: 'Bhs. Indo', id: 'bind', shortName: 'Bhs. Indonesia', name: 'Bahasa Indonesia', color: '#9E332B', defaultDay: 'Rabu', codeDefault: 'UNV-21010' },
  { sheet: 'Pend. Kewarganegaraan', id: 'pkn', shortName: 'Kewarganegaraan', name: 'Pendidikan Kewarganegaraan', color: '#5A428A', defaultDay: 'Kamis', codeDefault: 'UNV-21008' },
  { sheet: 'Bhs. Inggris', id: 'bing', shortName: 'Bhs. Inggris', name: 'Bahasa Inggris', color: '#2C6485', defaultDay: 'Kamis', codeDefault: 'UNV-1011' },
  { sheet: 'Ke-PGRI-an', id: 'pgri', shortName: 'Ke-PGRI-an', name: 'Ke-PGRI-an', color: '#9A6314', defaultDay: 'Kamis', codeDefault: 'UNV-1009' },
  { sheet: 'Pend. Pancasila', id: 'pancasila', shortName: 'Pancasila', name: 'Pendidikan Pancasila', color: '#8F2D49', defaultDay: 'Jumat', codeDefault: 'UNV-1007' },
  { sheet: 'Literasi Digital', id: 'litdig', shortName: 'Literasi Digital', name: 'Literasi Digital dan Sains', color: '#394B7A', defaultDay: 'Jumat', codeDefault: 'UNV-261211' },
];

export const DEFAULT_MODULES = [
  {
    id: 'mku',
    code: 'MKU',
    name: 'Mata Kuliah Universitas',
    shortName: 'MKU',
    phase: 'Aktif',
    status: 'active',
    description: 'Kalender pembagian dosen pengampu, ruang, dan jadwal mengajar lintas 9 mata kuliah universitas serta pelacakan SOP 06.SOP.LPKP.',
    owner: 'Koordinator MKU & LPKP',
    features: ['Kalender Drag & Drop', 'Rekap SKS Dosen', 'Audit 24 Surat Prodi', 'SOP 06.SOP.LPKP'],
  },
  {
    id: 'rpl',
    code: 'RPL',
    name: 'Rekognisi Pembelajaran Lampau',
    shortName: 'RPL',
    phase: 'Tahap 2',
    status: 'planned',
    description: 'Pengelolaan asesmen, konversi capaian pembelajaran, dokumen portofolio calon mahasiswa, dan verifikasi asesor program studi.',
    owner: 'Tim RPL LPKP',
    features: ['Pendaftaran & Asesmen', 'Konversi SKS', 'Arsip Portofolio'],
  },
  {
    id: 'semester-antara',
    code: 'SA',
    name: 'Semester Antara',
    shortName: 'Semester Antara',
    phase: 'Tahap 3',
    status: 'planned',
    description: 'Rekapitulasi pengajuan mata kuliah semester pendek dari program studi, penjadwalan kelas intensif, dan rekap beban dosen.',
    owner: 'Admin LPKP & Prodi',
    features: ['Usulan Kelas SA', 'Jadwal Intensif', 'Monitoring Perkuliahan'],
  },
  {
    id: 'elma',
    code: 'eLMA',
    name: 'eLMA (E-Learning UNIPMA)',
    shortName: 'eLMA',
    phase: 'Tahap 4',
    status: 'planned',
    description: 'Monitoring kesiapan kelas daring, integrasi perangkat pembelajaran (RPS/RTM), serta evaluasi pemanfaatan LMS oleh dosen.',
    owner: 'Tim eLMA LPKP',
    features: ['Audit Kelas Daring', 'Sinkronisasi RPS/RTM', 'Laporan Keaktifan'],
  },
];

export function extractGoogleSheetId(url) {
  const s = cleanText(url);
  if (!s) return null;
  const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/) || s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9_-]{25,}$/.test(s)) return s;
  return null;
}

export function extractGoogleFolderId(url) {
  const s = cleanText(url);
  const m = s.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

function getCellValueWithMerge(ws, r, c, merges) {
  const addr = XLSX.utils.encode_cell({ r, c });
  const cell = ws[addr];
  if (cell && cell.v !== undefined && cell.v !== null && cleanText(cell.v) !== '') {
    return cleanText(cell.v);
  }
  for (const m of merges) {
    if (r >= m.s.r && r <= m.e.r && c >= m.s.c && c <= m.e.c) {
      const top = ws[XLSX.utils.encode_cell({ r: m.s.r, c: m.s.c })];
      if (top && top.v !== undefined && top.v !== null) return cleanText(top.v);
    }
  }
  return '';
}

function getMergeId(r, c, merges) {
  for (const m of merges) {
    if (r >= m.s.r && r <= m.e.r && c >= m.s.c && c <= m.e.c && (m.e.r > m.s.r || m.e.c > m.s.c)) {
      return `${m.s.r}:${m.s.c}-${m.e.r}:${m.e.c}`;
    }
  }
  return null;
}

function parseCoordinator(ws) {
  const raw = cleanText(ws['A1']?.v);
  const m = raw.match(/:\s*(.+)$/);
  return m ? cleanText(m[1]) : raw || 'Belum ditentukan';
}

function findHeaderRow(ws, range) {
  for (let r = 0; r <= Math.min(5, range.e.r); r++) {
    const a = cleanText(ws[XLSX.utils.encode_cell({ r, c: 0 })]?.v).toLowerCase();
    const b = cleanText(ws[XLSX.utils.encode_cell({ r, c: 1 })]?.v).toLowerCase();
    if ((a.startsWith('no') || b === 'fakultas') && cleanText(ws[XLSX.utils.encode_cell({ r, c: 2 })]?.v).toLowerCase().includes('program')) {
      return r;
    }
  }
  return 2;
}

function extractMainColumns(ws, headerRow, maxCol) {
  const headers = [];
  for (let c = 0; c <= Math.min(maxCol, 18); c++) {
    headers.push(cleanText(ws[XLSX.utils.encode_cell({ r: headerRow, c })]?.v).toLowerCase());
  }

  let mainEnd = headers.length - 1;
  for (let c = 10; c < headers.length; c++) {
    if (!headers[c]) {
      mainEnd = c - 1;
      break;
    }
  }

  const findIdx = (predicate, start = 0, end = mainEnd) => {
    for (let c = start; c <= end; c++) {
      if (predicate(headers[c], c)) return c;
    }
    return -1;
  };

  let codeCol = -1;
  let nameCol = -1;
  for (let c = 0; c <= mainEnd; c++) {
    if (headers[c].includes('kode')) codeCol = c;
    if (headers[c].includes('nama mata kuliah') || headers[c] === 'nama mk') nameCol = c;
  }

  const colMap = {
    mainEnd,
    no: findIdx(h => h.startsWith('no')),
    faculty: findIdx(h => h.includes('fakultas')),
    prodi: findIdx(h => h.includes('program studi') || h === 'prodi'),
    code: codeCol,
    courseName: nameCol,
    semester: findIdx(h => h.includes('semester')),
    sks: findIdx(h => h === 'sks'),
    className: findIdx(h => h.includes('kelas') && !h.includes('jumlah') && !h.includes('mhs') && !h.includes('mahasiswa')),
    students: findIdx(h => h.includes('jumlah') && (h.includes('mhs') || h.includes('mahasiswa'))),
    day: findIdx(h => h.includes('jadwal')),
    timeSlot: findIdx(h => h.includes('jam')),
    lecturer: findIdx(h => h.includes('dosen')),
    notes: findIdx(h => h.includes('keterangan')),
    room: findIdx(h => h.includes('ruang')),
    altCode: -1,
    altCourseName: -1,
  };

  for (let c = 0; c < codeCol; c++) {
    if (headers[c].includes('kode')) colMap.altCode = c;
    if (headers[c].includes('nama mata kuliah')) colMap.altCourseName = c;
  }

  const poolDosen = findIdx(h => h.includes('dosen'), mainEnd + 1, headers.length - 1);
  const poolHomebase = findIdx(h => h.includes('homebase'), mainEnd + 1, headers.length - 1);

  return { colMap, poolDosen, poolHomebase, headers };
}

function guessProdiFromFilename(fileName) {
  const lower = fileName.toLowerCase();
  if (lower.includes('pajak')) return 'D3 Manajemen Pajak';
  if (lower.includes('manajemen')) return 'Manajemen';
  if (lower.includes('101. permohonan dosen mkdu')) return 'Akuntansi';
  if (lower.includes('6. permohonan dosen mkdu')) return 'Hukum';
  if (lower.includes('ikor')) return 'Ilmu Keolahragaan';
  if (lower.includes('20261204-140')) return 'Farmasi';
  if (lower.includes('pbsi')) return 'PBSI';
  if (lower.includes('pte')) return 'Pend. Teknik Elektro';
  if (lower.includes('bimbingan')) return 'Bimbingan Konseling';
  if (lower.includes('pend. akuntansi')) return 'Pendidikan Akuntansi';
  if (lower.includes('biologi')) return 'Pendidikan Biologi';
  if (lower.includes('ekonomi')) return 'Pendidikan Ekonomi';
  if (lower.includes('fisika')) return 'Pendidikan Fisika';
  if (lower.includes('ipa')) return 'Pendidikan IPA';
  if (lower.includes('matematika')) return 'Pendidikan Matematika';
  if (lower.includes('sejarah')) return 'Pendidikan Sejarah';
  if (lower.includes('paud')) return 'PG PAUD';
  if (lower.includes('pgsd')) return 'PGSD';
  if (lower.includes('ppkn')) return 'PPKn';
  if (lower.includes('elektro')) return 'Teknik Elektro';
  if (lower.includes('sistem informasi')) return 'Sistem Informasi';
  if (lower.includes('industri')) return 'Teknik Industri';
  if (lower.includes('074.usulan')) return 'Teknik Informatika';
  if (lower.includes('154.permohonan')) return 'Teknik Kimia';
  return 'Lainnya';
}

export function parseWorkbookMku(wb, sourceLabel = 'MKU-Data.xlsx') {
  const lecturerMap = new Map();
  const registerLecturer = (rawName, homebase = '', courseShort = '') => {
    const name = cleanText(rawName);
    if (!name || name.toLowerCase().includes('jumlah sks') || name.length < 4) return;
    const key = normalizeName(name);
    if (!lecturerMap.has(key)) {
      lecturerMap.set(key, {
        id: `lec-${lecturerMap.size + 1}`,
        name,
        homebase: cleanText(homebase),
        courses: courseShort ? [courseShort] : [],
      });
    } else {
      const existing = lecturerMap.get(key);
      if (!existing.homebase && cleanText(homebase)) existing.homebase = cleanText(homebase);
      if (courseShort && !existing.courses.includes(courseShort)) existing.courses.push(courseShort);
    }
  };

  for (const hiddenName of ['KWU', 'KWUlama']) {
    const ws = wb.Sheets[hiddenName];
    if (!ws || !ws['!ref']) continue;
    const range = XLSX.utils.decode_range(ws['!ref']);
    const headerRow = findHeaderRow(ws, range);
    const { poolDosen, poolHomebase } = extractMainColumns(ws, headerRow, range.e.c);
    if (poolDosen >= 0) {
      for (let r = headerRow + 1; r <= range.e.r; r++) {
        const name = cleanText(ws[XLSX.utils.encode_cell({ r, c: poolDosen })]?.v);
        const hb = poolHomebase >= 0 ? cleanText(ws[XLSX.utils.encode_cell({ r, c: poolHomebase })]?.v) : '';
        if (name) registerLecturer(name, hb, 'Kewirausahaan');
      }
    }
  }

  const mkuCourses = [];
  const mkuClasses = [];
  const sheetNotes = [];

  for (const cfg of COURSE_SHEETS) {
    const ws = wb.Sheets[cfg.sheet];
    if (!ws || !ws['!ref']) continue;
    const range = XLSX.utils.decode_range(ws['!ref']);
    const merges = ws['!merges'] || [];
    const coordinator = parseCoordinator(ws);
    const headerRow = findHeaderRow(ws, range);
    const { colMap, poolDosen, poolHomebase } = extractMainColumns(ws, headerRow, range.e.c);

    registerLecturer(coordinator, '', cfg.shortName);

    if (poolDosen >= 0) {
      for (let r = headerRow + 1; r <= range.e.r; r++) {
        const name = cleanText(ws[XLSX.utils.encode_cell({ r, c: poolDosen })]?.v);
        const hb = poolHomebase >= 0 ? cleanText(ws[XLSX.utils.encode_cell({ r, c: poolHomebase })]?.v) : '';
        if (name) registerLecturer(name, hb, cfg.shortName);
      }
    }

    const courseObj = {
      id: cfg.id,
      sheetName: cfg.sheet,
      shortName: cfg.shortName,
      name: cfg.name,
      code: cfg.codeDefault,
      coordinator,
      color: cfg.color,
      defaultDay: cfg.defaultDay,
      notes: '',
    };

    let rowIdx = 0;
    for (let r = headerRow + 1; r <= range.e.r; r++) {
      const faculty = colMap.faculty >= 0 ? getCellValueWithMerge(ws, r, colMap.faculty, merges) : '';
      const prodi = colMap.prodi >= 0 ? getCellValueWithMerge(ws, r, colMap.prodi, merges) : '';
      const rawNoteFlag = colMap.faculty >= 0 ? cleanText(ws[XLSX.utils.encode_cell({ r, c: colMap.faculty })]?.v) : '';

      if (rawNoteFlag.toLowerCase().startsWith('catatan')) {
        const noteText = cleanText(ws[XLSX.utils.encode_cell({ r, c: colMap.prodi })]?.v);
        courseObj.notes = noteText;
        sheetNotes.push({ courseId: cfg.id, note: noteText });
        continue;
      }

      if (!faculty && !prodi) continue;

      rowIdx += 1;
      const code = colMap.code >= 0 ? getCellValueWithMerge(ws, r, colMap.code, merges) : cfg.codeDefault;
      const courseName = colMap.courseName >= 0 ? getCellValueWithMerge(ws, r, colMap.courseName, merges) : cfg.name;
      const semester = colMap.semester >= 0 ? getCellValueWithMerge(ws, r, colMap.semester, merges) : '';
      const sksRaw = colMap.sks >= 0 ? getCellValueWithMerge(ws, r, colMap.sks, merges) : '2';
      const className = colMap.className >= 0 ? getCellValueWithMerge(ws, r, colMap.className, merges) : '';
      const studentCountRaw = colMap.students >= 0 ? getCellValueWithMerge(ws, r, colMap.students, merges) : '';
      const studentMerge = colMap.students >= 0 ? getMergeId(r, colMap.students, merges) : null;
      const day = colMap.day >= 0 ? getCellValueWithMerge(ws, r, colMap.day, merges) : '';
      const timeSlot = colMap.timeSlot >= 0 ? getCellValueWithMerge(ws, r, colMap.timeSlot, merges) : '';
      const lecturer = colMap.lecturer >= 0 ? getCellValueWithMerge(ws, r, colMap.lecturer, merges) : '';
      const notes = colMap.notes >= 0 ? getCellValueWithMerge(ws, r, colMap.notes, merges) : '';
      const room = colMap.room >= 0 ? getCellValueWithMerge(ws, r, colMap.room, merges) : '';

      const altNote = colMap.altCourseName >= 0 ? cleanText(ws[XLSX.utils.encode_cell({ r, c: colMap.altCourseName })]?.v) : '';
      const combinedNotes = [notes, altNote ? `Catatan kurikulum: ${altNote}` : ''].filter(Boolean).join(' · ');

      if (lecturer) registerLecturer(lecturer, '', cfg.shortName);
      const isMergedHint = studentMerge ? `${cfg.id}-m-${studentMerge}` : '';

      mkuClasses.push({
        id: `${cfg.id}-${rowIdx}`,
        courseId: cfg.id,
        courseShortName: cfg.shortName,
        courseCode: code || cfg.codeDefault,
        courseName: courseName || cfg.name,
        faculty,
        prodi,
        semester: semester || '-',
        sks: Number(sksRaw) || 2,
        className: className || '-',
        studentCountRaw: studentCountRaw || '-',
        day,
        timeSlot,
        lecturer,
        room,
        notes: combinedNotes,
        campus: combinedNotes.toLowerCase().includes('ngawi') ? 'Kampus Ngawi' : 'Kampus 1 Madiun',
        sessionType: combinedNotes.toLowerCase().includes('sore') ? 'Kelas Sore' : combinedNotes.toLowerCase().includes('pagi') ? 'Kelas Pagi' : 'Belum ditentukan',
        mergeGroup: isMergedHint,
        status: lecturer && room && day && timeSlot ? 'Terjadwal' : lecturer || room || day ? 'Sebagian' : 'Menunggu Pembagian',
        updatedAt: new Date().toISOString(),
        updatedBy: `Sinkron ${sourceLabel}`,
      });
    }

    mkuCourses.push(courseObj);
  }

  return {
    mkuCourses,
    mkuClasses,
    lecturers: [...lecturerMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
    sheetNotes,
  };
}

export function buildSeedDatabase(dataSourcesOverride = {}) {
  const wb = XLSX.readFile(SOURCE_XLSX);
  const parsed = parseWorkbookMku(wb, 'MKU-Data.xlsx');
  const dataSources = { ...DEFAULT_DATA_SOURCES, ...dataSourcesOverride };

  const roomDefs = [
    { id: 'room-a301', name: 'A301-A302', capacity: 60, campus: 'Kampus 1 Madiun', notes: 'Ruang gabungan MKU kapasitas ±50–60 mhs', policyDays: { 'Agama Islam': 'Senin', 'Kewirausahaan': 'Selasa', 'Bhs. Indonesia': 'Rabu', 'Bhs. Inggris': 'Kamis', 'Non-Agama Islam': 'Sabtu' } },
    { id: 'room-a308', name: 'A308-A309', capacity: 60, campus: 'Kampus 1 Madiun', notes: 'Ruang gabungan MKU kapasitas ±50–60 mhs', policyDays: { 'Agama Islam': 'Senin', 'Kewirausahaan': 'Selasa', 'Bhs. Indonesia': 'Rabu', 'Ke-PGRI-an': 'Kamis' } },
    { id: 'room-a311', name: 'A311-A312', capacity: 70, campus: 'Kampus 1 Madiun', notes: 'Ruang gabungan kapasitas terbesar (±35–70 mhs)', policyDays: {} },
    { id: 'room-a313', name: 'A313-A314', capacity: 70, campus: 'Kampus 1 Madiun', notes: 'Ruang gabungan MKU (KWU/kelas besar)', policyDays: {} },
    { id: 'room-e303', name: 'E303', capacity: 45, campus: 'Kampus 1 Madiun', notes: 'Ruang reguler tambahan Gedung E', policyDays: {} },
    { id: 'room-ngawi', name: 'D.2 Ngawi', capacity: 40, campus: 'Kampus Ngawi', notes: 'MKU Kampus Ngawi dijadwalkan hari Rabu (Jam 7–13)', policyDays: { 'Agama Islam': 'Rabu', 'Non-Agama Islam': 'Rabu', 'Kewirausahaan': 'Rabu', 'Bhs. Indonesia': 'Rabu', 'Bhs. Inggris': 'Rabu', 'Ke-PGRI-an': 'Rabu' } },
  ];

  const documents = [
    {
      id: 'doc-sop-mku',
      title: 'SOP - Mata Kuliah Universitas (06.SOP.LPKP).pdf',
      fileName: 'SOP-MKU.pdf',
      category: 'sop',
      faculty: 'LPKP',
      prodi: 'Universitas',
      semester: dataSources.activeSemester,
      source: 'local',
      url: '/source/SOP-MKU.pdf',
      driveUrl: dataSources.sopUrl,
      driveId: '1_7qpYDwzecr5t7p5XnN-zzXxJ4HsxSoI',
      sizeBytes: 711898,
      uploadedBy: 'Dr. Liya Atika Anggrasari, M.Pd.',
      uploadedAt: '2026-08-15T08:00:00.000Z',
      verified: true,
      notes: 'Dokumen resmi SOP Penyelenggaraan MKU UNIPMA.',
    },
    {
      id: 'doc-xlsx-mku',
      title: 'Rekap Sebaran Usulan MKU Genap 2026-2027.xlsx',
      fileName: 'MKU-Data.xlsx',
      category: 'rekap_excel',
      faculty: 'LPKP',
      prodi: 'Universitas',
      semester: dataSources.activeSemester,
      source: 'local',
      url: '/source/MKU-Data.xlsx',
      driveUrl: dataSources.spreadsheetUrl,
      driveId: extractGoogleSheetId(dataSources.spreadsheetUrl),
      sizeBytes: 683791,
      uploadedBy: 'Admin LPKP',
      uploadedAt: '2026-12-30T08:30:00.000Z',
      verified: true,
      notes: 'Sumber data master spreadsheet Google Drive.',
    },
  ];

  if (fs.existsSync(DRIVE_TREE_JSON)) {
    const driveTree = JSON.parse(fs.readFileSync(DRIVE_TREE_JSON, 'utf8'));
    let idx = 1;
    for (const [folderLabel, info] of Object.entries(driveTree)) {
      const faculty = folderLabel.replace(' Shared folder', '').trim();
      for (const item of info.items || []) {
        const cleanTitle = item.tooltip.replace(/\s+PDF$/i, '').replace(/\.pdf\.pdf$/i, '.pdf').trim();
        documents.push({
          id: `doc-drive-${idx++}`,
          title: cleanTitle,
          fileName: cleanTitle,
          category: 'permohonan_prodi',
          faculty,
          prodi: guessProdiFromFilename(cleanTitle),
          semester: dataSources.activeSemester,
          source: 'gdrive',
          url: `https://drive.google.com/file/d/${item.id}/view`,
          driveUrl: `https://drive.google.com/file/d/${item.id}/view`,
          driveFolderUrl: `https://drive.google.com/drive/folders/${info.id}`,
          driveId: item.id,
          sizeBytes: 0,
          uploadedBy: `Operator Prodi (${faculty})`,
          uploadedAt: '2026-11-25T10:00:00.000Z',
          verified: true,
          notes: `Tersinkron dari folder Google Drive ${faculty}.`,
        });
      }
    }
  }

  const sopStages = [
    { step: 1, title: 'Usulan Koordinator MKU', owner: 'LPKP', sla: '-', document: 'Draft Surat Tugas Koordinator MKU', status: 'done', notes: '9 Koordinator MKU telah ditetapkan.' },
    { step: 2, title: 'Penerbitan SK Koordinator MKU', owner: 'Rektor / WR1', sla: '-', document: 'Surat Tugas Koordinator MKU', status: 'done', notes: 'SK diterbitkan sebagai dasar koordinasi.' },
    { step: 3, title: 'Pemberitahuan Permohonan MKU ke Prodi', owner: 'LPKP / WR1', sla: '-', document: 'Surat Edaran Kebutuhan MKU (LPKP)', status: 'done', notes: 'Edaran dikirim ke 5 fakultas.' },
    { step: 4, title: 'Pengusulan MKU oleh Program Studi', owner: 'Program Studi', sla: '-', document: 'Surat Permohonan Kebutuhan MKU (24 PDF di Drive)', status: 'done', notes: '24 surat permohonan prodi telah diterima di Google Drive.' },
    { step: 5, title: 'Rekapitulasi Sebaran MKU', owner: 'LPKP', sla: '3 bulan', document: 'Spreadsheet Rekap Sebaran Pengusulan MKU', status: 'done', notes: '9 mata kuliah umum berhasil direkap.' },
    { step: 6, title: 'Koordinasi Sebaran MKU', owner: 'Koordinator MKU', sla: 'Aktif', document: 'Dosen, Ruang, Jadwal, RPS, RTM, Evaluasi, Bobot SIM', status: 'in_progress', notes: 'Pembagian dosen, ruang, dan jam mengajar melalui kalender.' },
    { step: 7, title: 'Konfirmasi Sebaran MKU (WR1)', owner: 'Wakil Rektor 1', sla: '5 hari kerja', document: 'Lembar Persetujuan WR1', status: 'pending', notes: 'Menunggu finalisasi seluruh koordinator MKU.' },
    { step: 8, title: 'Pemberitahuan Sebaran MKU ke Prodi', owner: 'LPKP', sla: '-', document: 'Surat Edaran Pemenuhan Jadwal MKU', status: 'pending', notes: 'Dapat dibuat melalui menu Automasi.' },
    { step: 9, title: 'Pelaksanaan Perkuliahan MKU', owner: 'Program Studi & Koordinator', sla: '1 semester', document: 'Berita acara & presensi', status: 'pending', notes: 'Sesuai jadwal yang telah dikonfirmasi WR1.' },
    { step: 10, title: 'Monitoring dan Evaluasi MKU', owner: 'LPKP', sla: 'Akhir semester', document: 'Laporan Monev MKU', status: 'pending', notes: 'Tindak lanjut kendala perkuliahan.' },
  ];

  const activityLog = [
    { id: 'log-1', actor: 'Admin LPKP', role: 'Admin LPKP', action: 'SYNC_SHEET', target: 'Google Sheets MKU', detail: `Memuat ${parsed.mkuClasses.length} kelas dari ${parsed.mkuCourses.length} MKU dan ${parsed.lecturers.length} dosen.`, timestamp: new Date().toISOString() },
    { id: 'log-2', actor: 'Admin LPKP', role: 'Admin LPKP', action: 'SYNC_DRIVE', target: 'Folder Permohonan Prodi', detail: `Mengindeks ${documents.filter(d => d.category === 'permohonan_prodi').length} dokumen PDF dari 5 fakultas.`, timestamp: new Date().toISOString() },
  ];

  return {
    meta: { ...OFFICIAL_INFO, activeSemester: dataSources.activeSemester },
    dataSources,
    lastSeededAt: new Date().toISOString(),
    modules: DEFAULT_MODULES,
    mkuCourses: parsed.mkuCourses,
    mkuClasses: parsed.mkuClasses,
    lecturers: parsed.lecturers,
    rooms: roomDefs,
    timeSlots: DEFAULT_TIME_SLOTS,
    documents,
    sopStages,
    sheetNotes: parsed.sheetNotes,
    activityLog,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  ensureDir(path.join(ROOT, 'data'));
  const db = buildSeedDatabase();
  writeDb(DB_PATH, db);
  console.log(`Seeded LPKP DB at ${DB_PATH}`);
  console.log(`Courses: ${db.mkuCourses.length}, Classes: ${db.mkuClasses.length}, Lecturers: ${db.lecturers.length}, Rooms: ${db.rooms.length}, Documents: ${db.documents.length}`);
}
