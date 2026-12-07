import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sesi login tidak valid." }, { status: 401 });
    if (String(session.role).toLowerCase() !== "admin") {
      return NextResponse.json({ error: "Hanya administrator yang dapat melihat nilai ujian." }, { status: 403 });
    }

    const classId = new URL(request.url).searchParams.get("classId")?.trim();
    if (!classId) return NextResponse.json({ error: "Kelas harus dipilih." }, { status: 400 });

    const db = await getDb();
    const klass = await db.collection("kelas").findOne({ id: classId });
    if (!klass) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });

    const exams = await db.collection("exams").find({ classId: String(klass.id) })
      .project({ _id: 0, id: 1, title: 1, subject: 1, major: 1, classId: 1, className: 1, createdAt: 1, questions: 1, duration: 1 })
      .sort({ createdAt: -1 }).toArray();
    const examIds = exams.map((exam: any) => String(exam.id));
    const submissions = examIds.length
      ? await db.collection("examSubmissions").find({ examId: { $in: examIds } }).sort({ submittedAt: -1 }).toArray()
      : [];
    const examById = new Map(exams.map((exam: any) => [String(exam.id), exam]));

    const data = await Promise.all(submissions.map(async (submission: any) => {
      const student = await db.collection("siswa").findOne({
        $or: [
          { userId: String(submission.studentUserId ?? "") },
          { id: String(submission.studentUserId ?? "") },
        ],
      }, { projection: { _id: 0, nama: 1, nis: 1, email: 1 } });
      const exam: any = examById.get(String(submission.examId));
      return {
        id: String(submission.id ?? submission._id),
        examId: String(submission.examId),
        examTitle: String(exam?.title ?? submission.examTitle ?? "Ujian Semester"),
        subject: String(exam?.subject ?? ""),
        studentUserId: String(submission.studentUserId ?? ""),
        studentName: String(student?.nama ?? submission.studentName ?? "Siswa"),
        nis: String(student?.nis ?? ""),
        score: Number(submission.finalScore ?? submission.score ?? 0),
        essayPending: Boolean(submission.essayPending),
        submittedAt: submission.submittedAt ?? null,
        answers: submission.answers ?? {},
        questions: (exam?.questions ?? []).map(({ correctAnswer, ...question }: any) => question),
        manualScore: submission.manualScore ?? null,
      };
    }));

    return NextResponse.json({
      class: { id: String(klass.id), name: String(klass.nama ?? klass.namaKelas ?? ""), major: String(klass.jurusan ?? "") },
      exams: exams.map((exam: any) => ({
        id: String(exam.id), title: String(exam.title ?? ""), subject: String(exam.subject ?? ""),
        questionCount: Array.isArray(exam.questions) ? exam.questions.length : 0,
        submissionCount: submissions.filter((item: any) => String(item.examId) === String(exam.id)).length,
      })),
      data,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/exams/results", error);
    return NextResponse.json({ error: "Gagal memuat hasil ujian." }, { status: 500 });
  }
}


export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sesi login tidak valid." }, { status: 401 });
    if (String(session.role).toLowerCase() !== "admin") {
      return NextResponse.json({ error: "Hanya administrator yang dapat mengubah nilai ujian." }, { status: 403 });
    }
    const body = await request.json();
    const submissionId = String(body.submissionId ?? "").trim();
    const score = Number(body.score);
    if (!submissionId || !Number.isFinite(score) || score < 0 || score > 100) {
      return NextResponse.json({ error: "ID pengumpulan dan nilai 0–100 wajib diisi." }, { status: 400 });
    }
    const db = await getDb();
    const result = await db.collection("examSubmissions").updateOne(
      { id: submissionId },
      { $set: { finalScore: Math.round(score), essayPending: false, gradedAt: new Date().toISOString(), gradedBy: session.userId } },
    );
    if (!result.matchedCount) return NextResponse.json({ error: "Data pengumpulan ujian tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ ok: true, score: Math.round(score) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("PATCH /api/exams/results", error);
    return NextResponse.json({ error: "Gagal menyimpan nilai ujian." }, { status: 500 });
  }
}
