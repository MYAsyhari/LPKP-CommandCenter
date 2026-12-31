import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { MkuClass, MkuCourse } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function formatBytes(bytes: number): string {
  if (!bytes) return 'GDrive';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(iso: string): string {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function getCategoryLabel(cat: string): string {
  switch (cat) {
    case 'permohonan_prodi':
      return 'Permohonan Prodi';
    case 'sop':
      return 'SOP Resmi';
    case 'rekap_excel':
      return 'Rekap Excel';
    case 'rps_rtm':
      return 'RPS / RTM';
    case 'surat_edaran':
      return 'Surat Edaran';
    default:
      return 'Lainnya';
  }
}

export function generateCoordinatorMessage(
  course: MkuCourse,
  classes: MkuClass[],
  semester: string
): string {
  const list = classes.filter(c => c.courseId === course.id);
  const missingLec = list.filter(c => !c.lecturer).length;
  const missingRoom = list.filter(c => !c.room).length;
  const missingTime = list.filter(c => !c.day || !c.timeSlot).length;

  return [
    `Assalamu'alaikum Wr. Wb. / Selamat pagi,`,
    `Yth. *${course.coordinator}*`,
    `Koordinator Mata Kuliah Universitas *${course.name}* (${course.code})`,
    ``,
    `Sesuai tahapan ke-6 *06.SOP.LPKP* (Koordinasi Sebaran MKU Semester ${semester}), mohon bantuan Bapak/Ibu untuk melengkapi pembagian dosen pengampu, ruang, dan waktu mengajar pada *LPKP Command Center*.`,
    ``,
    `Ringkasan Status Saat Ini:`,
    `- Total Kelas Usulan Prodi: ${list.length} kelas`,
    `- Belum ada Dosen Pengampu: ${missingLec} kelas`,
    `- Belum ada Ruang Kuliah: ${missingRoom} kelas`,
    `- Belum ada Hari/Jam Mengajar: ${missingTime} kelas`,
    `- Hari Prioritas Ruang: ${course.defaultDay}`,
    ``,
    `Mohon dapat dilengkapi agar kami dapat segera mengajukan konfirmasi kepada Wakil Rektor I (batas 5 hari kerja).`,
    ``,
    `Terima kasih atas kerja samanya.`,
    `Wassalamu'alaikum Wr. Wb.`,
    `LPKP Universitas PGRI Madiun`,
  ].join('\n');
}

export function generateAnnouncementLetter(
  courses: MkuCourse[],
  classes: MkuClass[],
  semester: string
): string {
  const total = classes.length;
  const scheduled = classes.filter(c => c.lecturer && c.room && c.day && c.timeSlot).length;
  const lines = courses.map((co, i) => {
    const list = classes.filter(c => c.courseId === co.id);
    const done = list.filter(c => c.lecturer && c.room && c.day && c.timeSlot).length;
    return `${i + 1}. ${co.name} (${co.coordinator}) — ${done}/${list.length} kelas terjadwal lengkap`;
  });

  return [
    `Yth. Dekan / Ketua Program Studi di Lingkungan Universitas PGRI Madiun`,
    ``,
    `Perihal: Pemberitahuan Sebaran & Pemenuhan Jadwal MKU Semester ${semester}`,
    `Ref: 06.SOP.LPKP (Tahap 8 - Pemberitahuan Sebaran MKU)`,
    ``,
    `Dengan hormat,`,
    `Menindaklanjuti usulan kebutuhan Mata Kuliah Universitas (MKU) dari Program Studi serta hasil koordinasi bersama para Koordinator MKU, bersama ini kami sampaikan status rekapitulasi sebaran MKU Semester ${semester}:`,
    ``,
    `Total Kelas: ${total} kelas (${scheduled} kelas terjadwal lengkap)`,
    ``,
    `Rincian per Mata Kuliah:`,
    ...lines,
    ``,
    `Data rinci jadwal, ruang, dan dosen pengampu dapat diakses dan diunduh dalam format Excel melalui LPKP Command & Data Center.`,
    ``,
    `Hormat kami,`,
    `Kepala LPKP Universitas PGRI Madiun`,
    `Dr. Liya Atika Anggrasari, M.Pd.`,
  ].join('\n');
}
