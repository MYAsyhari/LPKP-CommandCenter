export interface TimeSlot {
  code: string;
  label: string;
  startHour: number;
  endHour: number;
  session: 'Pagi' | 'Siang' | 'Sore';
}

export interface Official {
  role: string;
  name: string;
  title: string;
}

export interface MetaInfo {
  institution: string;
  unit: string;
  sopCode: string;
  sopDate: string;
  sopRevision: string;
  activeSemester: string;
  officials: Official[];
}

export interface DataSources {
  spreadsheetUrl: string;
  driveFolderUrl: string;
  sopUrl: string;
  activeSemester: string;
  lastSyncedAt: string;
  lastSyncStatus: 'ok' | 'error';
  lastSyncMessage: string;
}

export interface ModuleItem {
  id: string;
  code: string;
  name: string;
  shortName?: string;
  phase: string;
  status: 'active' | 'beta' | 'planned';
  description: string;
  owner: string;
  features: string[];
}

export interface MkuCourse {
  id: string;
  sheetName: string;
  shortName: string;
  name: string;
  code: string;
  coordinator: string;
  color: string;
  defaultDay: string;
  notes: string;
  totalClasses?: number;
  assignedLecturer?: number;
  assignedRoom?: number;
  assignedSchedule?: number;
  fullyScheduled?: number;
  totalStudents?: number;
  completionPct?: number;
}

export interface MkuClass {
  id: string;
  courseId: string;
  courseShortName: string;
  courseCode: string;
  courseName: string;
  faculty: string;
  prodi: string;
  semester: string;
  sks: number;
  className: string;
  studentCountRaw: string;
  day: string;
  timeSlot: string;
  lecturer: string;
  room: string;
  notes: string;
  campus: string;
  sessionType: string;
  mergeGroup: string;
  status: 'Terjadwal' | 'Sebagian' | 'Menunggu Pembagian';
  updatedAt: string;
  updatedBy: string;
}

export interface Lecturer {
  id: string;
  name: string;
  homebase: string;
  courses: string[];
}

export interface LecturerSummary {
  id: string;
  name: string;
  homebase: string;
  preferredCourses: string[];
  totalClasses: number;
  totalSks: number;
  courses: string[];
  schedules: Array<{
    classId: string;
    day: string;
    timeSlot: string;
    room: string;
    prodi: string;
    className: string;
    courseShortName: string;
    mergeGroup: string | null;
  }>;
  conflicts: number;
}

export interface RoomDef {
  id: string;
  name: string;
  capacity: number;
  campus: string;
  notes: string;
  policyDays: Record<string, string>;
}

export interface DocumentItem {
  id: string;
  title: string;
  fileName: string;
  category: 'sop' | 'rekap_excel' | 'permohonan_prodi' | 'rps_rtm' | 'surat_edaran' | 'lainnya';
  faculty: string;
  prodi: string;
  semester: string;
  source: 'local' | 'gdrive' | 'upload';
  url: string;
  driveUrl?: string;
  driveFolderUrl?: string;
  driveId?: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
  verified: boolean;
  notes: string;
}

export interface SopStage {
  step: number;
  title: string;
  owner: string;
  sla: string;
  document: string;
  status: 'done' | 'in_progress' | 'pending';
  notes: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ConflictItem {
  id: string;
  type: 'lecturer' | 'room';
  severity: 'high' | 'medium';
  day: string;
  timeSlot: string;
  resource: string;
  classIds: string[];
  message: string;
}

export interface ProdiAuditRow {
  key: string;
  prodi: string;
  faculty: string;
  classCount: number;
  courses: string[];
  documents: Array<{
    id: string;
    title: string;
    url: string;
    driveUrl?: string;
    source: string;
    uploadedAt: string;
  }>;
  status: 'lengkap' | 'surat_belum_direkap' | 'belum_ada_surat';
}

export interface ActivityLog {
  id: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  detail: string;
  timestamp: string;
}

export interface DashboardStats {
  totalClasses: number;
  assignedLecturer: number;
  assignedRoom: number;
  assignedSchedule: number;
  fullyScheduled: number;
  totalStudents: number;
  totalLecturers: number;
  activeLecturers: number;
  totalRooms: number;
  totalDocuments: number;
  conflictsCount: number;
  completionPct: number;
  byCourse: MkuCourse[];
  byFaculty: Array<{
    faculty: string;
    totalClasses: number;
    fullyScheduled: number;
    assignedLecturer: number;
    docsCount: number;
  }>;
  sopCompleted: number;
  sopTotal: number;
}

export interface BootstrapPayload {
  meta: MetaInfo;
  dataSources: DataSources;
  lastSeededAt: string;
  modules: ModuleItem[];
  mkuCourses: MkuCourse[];
  mkuClasses: MkuClass[];
  lecturers: Lecturer[];
  rooms: RoomDef[];
  timeSlots: TimeSlot[];
  documents: DocumentItem[];
  sopStages: SopStage[];
  sheetNotes: Array<{ courseId: string; note: string }>;
  activityLog: ActivityLog[];
  stats: DashboardStats;
  conflicts: ConflictItem[];
  lecturerSummary: LecturerSummary[];
  prodiAudit: ProdiAuditRow[];
}

export type RoleType = 'Admin LPKP' | 'Koordinator MKU' | 'Operator Prodi' | 'Wakil Rektor 1';

export interface ActiveUser {
  name: string;
  role: RoleType;
  scopeCourseId?: string;
  scopeProdi?: string;
}

export type PageId =
  | 'home'
  | 'mku-calendar'
  | 'mku-classes'
  | 'mku-lecturers'
  | 'mku-sop'
  | 'data-center'
  | 'automations'
  | 'rpl'
  | 'semester-antara'
  | 'elma';
