import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const normalise = (value: unknown) => String(value ?? "").trim().replace(/\s+/g, "").toLocaleLowerCase("id-ID");
async function findStudentProfile(db: any, session: any) {
  return db.collection("siswa").findOne({ $or: [
    { userId: session.userId }, { email: session.email }, { id: session.userId },
    { $expr: { $eq: [{ $toLower: { $ifNull: ["$email", ""] } }, String(session.email ?? "").toLowerCase()] } },
  ] });
}
async function resolveStudentTarget(db: any, profile: any) {
  const classId = String(profile?.kelasId ?? "").trim();
  const className = String(profile?.kelas ?? profile?.namaKelas ?? "").trim();
  let klass = classId ? await db.collection("kelas").findOne({ id: classId }) : null;
  if (!klass && className) {
    const allClasses = await db.collection("kelas").find({}, { projection: { _id: 0 } }).toArray();
    klass = allClasses.find((item: any) => normalise(item.nama ?? item.namaKelas) === normalise(className)) ?? null;
  }
  return {
    classId: String(klass?.id ?? classId),
    className: String(klass?.nama ?? klass?.namaKelas ?? className),
    major: normalise(klass?.jurusan ?? profile?.jurusan),
  };
}
function examMatchesStudent(exam: any, target: { classId: string; className: string; major: string }) {
  const sameClass = (!!target.classId && String(exam.classId ?? "") === target.classId)
    || (!!target.className && normalise(exam.className) === normalise(target.className));
  return sameClass && normalise(exam.major) === target.major && normalise(exam.status) === "terbit";
}

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sesi login tidak valid." }, { status: 401 });
    const db = await getDb();
    if (String(session.role).toLowerCase() === "admin") {
      const rows = await db.collection("exams").find({}).sort({ createdAt: -1 }).toArray();
      return NextResponse.json({ data: rows.map(({ _id, ...row }: any) => row) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (String(session.role).toLowerCase() !== "siswa") return NextResponse.json({ error: "Akses ujian tidak tersedia untuk role ini." }, { status: 403 });

    const profile = await findStudentProfile(db, session);
    if (!profile) return NextResponse.json({ data: [], diagnostic: "Profil siswa belum terhubung ke akun." }, { headers: { "Cache-Control": "no-store" } });
    const target = await resolveStudentTarget(db, profile);
    if (!target.classId && !target.className) return NextResponse.json({ data: [], diagnostic: "Kelas siswa belum terhubung." }, { headers: { "Cache-Control": "no-store" } });

    const requestedId = new URL(request.url).searchParams.get("id");
    if (requestedId) {
      const detail = await db.collection("exams").findOne({ id: requestedId });
      if (!detail || !examMatchesStudent(detail, target)) return NextResponse.json({ error: "Ujian tidak tersedia untuk kelas dan jurusan akun Anda." }, { status: 403 });
      const { _id, ...examSafe } = detail as any;
      examSafe.questions = (examSafe.questions ?? []).map(({ correctAnswer, ...q }: any) => q);
      return NextResponse.json({ data: examSafe }, { headers: { "Cache-Control": "no-store" } });
    }

    // Ambil kandidat terbit, lalu cocokkan kelas dan jurusan dengan data kelas resmi.
    // Pendekatan ini tetap mendukung data lama yang hanya menyimpan nama kelas.
    const candidates = await db.collection("exams").find({ status: { $in: ["Terbit", "terbit"] } }).sort({ createdAt: -1 }).toArray();
    const rows = candidates.filter((exam: any) => examMatchesStudent(exam, target));
    const ids = rows.map((r: any) => String(r.id));
    const submitted = ids.length ? await db.collection("examSubmissions").find(
      { examId: { $in: ids }, studentUserId: session.userId },
      { projection: { examId: 1, score: 1, essayPending: 1, submittedAt: 1 } },
    ).toArray() : [];
    const byExam = new Map(submitted.map((r: any) => [String(r.examId), r]));
    return NextResponse.json({ data: rows.map(({ _id, questions, ...row }: any) => ({
      ...row,
      questionCount: Array.isArray(questions) ? questions.length : 0,
      submitted: byExam.has(String(row.id)),
    })) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/exams", error);
    return NextResponse.json({ error: "Gagal memuat ujian." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sesi login tidak valid." }, { status: 401 });
    if (String(session.role).toLowerCase() !== "admin") return NextResponse.json({ error: "Hanya admin yang dapat membuat ujian." }, { status: 403 });
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const major = String(body.major ?? "").trim();
    const classId = String(body.classId ?? "").trim();
    const questions = Array.isArray(body.questions) ? body.questions : [];
    if (!title || !major || !classId || !questions.length) return NextResponse.json({ error: "Judul, jurusan, kelas, dan minimal satu soal wajib diisi." }, { status: 400 });
    if (questions.length > 200) return NextResponse.json({ error: "Maksimal 200 soal per ujian." }, { status: 400 });
    const normalized = questions.map((q: any, index: number) => {
      const type = q.type === "essay" ? "essay" : "pg";
      const question = String(q.question ?? "").trim();
      const points = Math.max(1, Math.min(100, Number(q.points) || 1));
      if (!question) throw new Error(`Soal nomor ${index + 1} belum diisi.`);
      if (type === "pg" && (!Array.isArray(q.options) || q.options.length < 2 || q.options.some((v: unknown) => !String(v ?? "").trim()) || !Number.isInteger(Number(q.correctAnswer)) || Number(q.correctAnswer) < 0 || Number(q.correctAnswer) >= q.options.length)) throw new Error(`Pilihan atau kunci jawaban soal nomor ${index + 1} tidak valid.`);
      return { id: String(q.id ?? randomUUID()), type, question, points, ...(type === "pg" ? { options: q.options.map((v: unknown) => String(v).trim()), correctAnswer: Number(q.correctAnswer) } : {}) };
    });
    const db = await getDb();
    const klass = await db.collection("kelas").findOne({ id: classId });
    if (!klass) return NextResponse.json({ error: "Kelas tujuan tidak ditemukan." }, { status: 404 });
    if (normalise(klass.jurusan) !== normalise(major)) return NextResponse.json({ error: "Jurusan kelas tidak sesuai dengan target ujian." }, { status: 400 });
    const row = {
      id: `exam-${randomUUID()}`, title, description: String(body.description ?? "").trim(),
      subject: String(body.subject ?? "").trim(), major: String(klass.jurusan ?? major).trim(),
      classId: String(klass.id), className: String(klass.nama ?? klass.namaKelas ?? ""),
      duration: Math.max(5, Math.min(300, Number(body.duration) || 90)),
      startAt: body.startAt ? String(body.startAt) : "", endAt: body.endAt ? String(body.endAt) : "",
      status: body.status === "Draft" ? "Draft" : "Terbit", questions: normalized,
      createdBy: session.userId, createdAt: new Date().toISOString(),
    };
    await db.collection("exams").insertOne(row);
    const { _id, ...safe } = row as any;
    return NextResponse.json({ data: safe }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal membuat ujian.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sesi login tidak valid." }, { status: 401 });
    if (String(session.role).toLowerCase() !== "admin") return NextResponse.json({ error: "Hanya admin yang dapat menghapus ujian." }, { status: 403 });
    const id = new URL(request.url).searchParams.get("id") ?? "";
    const db = await getDb();
    const result = await db.collection("exams").deleteOne({ id });
    if (!result.deletedCount) return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
    await db.collection("examSubmissions").deleteMany({ examId: id });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("DELETE /api/exams", error);
    return NextResponse.json({ error: "Gagal menghapus ujian." }, { status: 500 });
  }
}
