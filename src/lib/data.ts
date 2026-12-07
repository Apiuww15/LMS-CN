export type UserRole = "Admin" | "Guru" | "Siswa" | "Kurikulum" | "Kepsek";
export type UserStatus = "Aktif" | "Non-aktif";

export interface UserRecord {
  id: string;
  nama: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  telepon?: string;
  kelas?: string;
  nip?: string;
  nis?: string;
  createdAt: string;
}

export interface GuruRecord { id: string; userId?: string; nama: string; nip: string; email: string; mapel: string; mapelId?: string; mapelIds?: string[]; teachingAssignments?: { mapelId: string; kelasIds: string[] }[]; kelas: string; kelasId?: string; waliKelas?: string; waliKelasId?: string; status: UserStatus; }
export interface SiswaRecord { id: string; jabatanKelas?: string; userId?: string; nama: string; nis: string; nik?: string; kelas: string; kelasId?: string; jurusan: string; email: string; tempatLahir?: string; tanggalLahir?: string; jenisKelamin?: string; agama?: string; alamat?: string; telepon?: string; namaAyah?: string; pekerjaanAyah?: string; teleponOrangTua?: string; namaIbu?: string; namaWali?: string; asalSekolah?: string; tahunLulus?: string; noKartuKeluarga?: string; status: UserStatus; }
export interface KelasRecord { id: string; nama: string; tingkat: string; jurusan: string; wali: string; waliGuruId?: string; waliUserId?: string; jumlah: number; }
export interface MapelRecord { id: string; kode: string; nama: string; kelompok?: string; jam: number; guru: string[] | string; guruIds?: string[]; }
export interface MaterialRecord { id: string; judul: string; mapel: string; kelas: string; type: string; status: string; updated: string; deskripsi?: string; fileId?: string; fileName?: string; fileSize?: number; ownerId?: string; ownerEmail?: string; createdAt?: string; }
export interface TaskRecord { id: string; judul: string; mapel: string; kelas: string; deadline: string; status: string; pengumpulan: number; total: number; deskripsi?: string; fileId?: string; fileName?: string; fileType?: string; fileSize?: number; ownerId?: string; ownerEmail?: string; createdAt?: string; }
export interface SubmissionRecord { id: string; taskId: string; studentUserId: string; studentName: string; nis?: string; kelas: string; fileId: string; fileName: string; submittedAt: string; status: "Dikumpulkan" | "Dinilai" | "Terlambat"; nilai?: number; feedback?: string; }
export interface ExamQuestion { id: string; type: "pg" | "essay"; question: string; options?: string[]; correctAnswer?: number; points: number; }
export interface ExamRecord { id: string; title: string; description: string; subject: string; subjectId?: string; major: string; classId: string; className: string; duration: number; startAt?: string; endAt?: string; status: "Draft" | "Terbit" | "Selesai"; questions: ExamQuestion[]; createdBy: string; createdAt: string; }
export interface ExamSubmission { id: string; examId: string; studentUserId: string; studentName: string; classId: string; answers: Record<string, number | string>; score: number; essayPending: boolean; submittedAt: string; }
export interface Announcement { id: string; judul: string; isi: string; audience: "Semua" | "Guru" | "Siswa"; tanggal: string; status: string; attachments?: { fileId: string; fileName: string; contentType: string; size: number }[]; }
export interface GradeRecord { id: string; siswa: string; nis: string; kelas: string; mapel: string; tugas: number; uts: number; uas: number; akhir: number; predikat: string; }
export interface AttendanceRecord { id: string; siswaId: string; siswaUserId?: string; kelasId?: string; siswa: string; nis: string; kelas: string; tanggal: string; status: "Hadir" | "Izin" | "Alpa"; waktu?: string; markedAt?: string; catatan: string; }
export interface ScheduleRecord { id: string; hari: string; jam: string; jamMulai?: string; jamSelesai?: string; mapel: string; mapelId?: string; kelas: string; kelasId?: string; guru: string; guruId?: string; guruProfileId?: string; createdBy?: string; createdAt?: string; }
export interface ReportRecord { id: string; judul: string; tanggal: string; format: "PDF" | "WORD" | "XLSX" | "CSV"; status: "Siap" | "Proses" | "Diunduh"; jenis: string; periode?: string; }
export interface ActionRecord { id: string; title: string; detail: string; time: string; }

/**
 * Data awal aplikasi sengaja KOSONG.
 * Semua data operasional harus berasal dari MongoDB.
 */
export const seed = {
  users: [] as UserRecord[],
  guru: [] as GuruRecord[],
  siswa: [] as SiswaRecord[],
  kelas: [] as KelasRecord[],
  mapel: [] as MapelRecord[],
  material: [] as MaterialRecord[],
  tasks: [] as TaskRecord[],
  submissions: [] as SubmissionRecord[],
  announcements: [] as Announcement[],
  exams: [] as ExamRecord[],
  examSubmissions: [] as ExamSubmission[],
  grades: [] as GradeRecord[],
  attendance: [] as AttendanceRecord[],
  schedules: [] as ScheduleRecord[],
  reports: [] as ReportRecord[],
  actions: [] as ActionRecord[],
};

/** Jurusan resmi SMK Citra Negara yang digunakan pada form/validasi UI. */
export const MAJORS = [
  "DKV",
  "MPLB",
  "PPLG",
  "Perhotelan",
  "TJKT",
  "Pemasaran",
] as const;

export type Major = (typeof MAJORS)[number];
