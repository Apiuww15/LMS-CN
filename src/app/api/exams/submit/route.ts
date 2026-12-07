import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const normalise = (value: unknown) => String(value ?? "").trim().replace(/\s+/g, "").toLocaleLowerCase("id-ID");

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sesi login tidak valid." }, { status: 401 });
    if (String(session.role).toLowerCase() !== "siswa") return NextResponse.json({ error: "Hanya siswa yang dapat mengerjakan ujian." }, { status: 403 });
    const { examId, answers } = await request.json();
    if (!examId || !answers || typeof answers !== "object" || Array.isArray(answers)) return NextResponse.json({ error: "Jawaban ujian tidak valid." }, { status: 400 });
    const db = await getDb();
    const exam = await db.collection("exams").findOne({ id: String(examId), status: { $in: ["Terbit", "terbit"] } });
    if (!exam) return NextResponse.json({ error: "Ujian tidak tersedia." }, { status: 404 });
    const profile = await db.collection("siswa").findOne({ $or: [{ userId: session.userId }, { email: session.email }, { id: session.userId }, { $expr: { $eq: [{ $toLower: { $ifNull: ["$email", ""] } }, String(session.email ?? "").toLowerCase()] } }] });
    if (!profile) return NextResponse.json({ error: "Profil siswa belum terhubung ke akun." }, { status: 403 });
    const classId = String(profile.kelasId ?? "").trim();
    const className = String(profile.kelas ?? profile.namaKelas ?? "").trim();
    let klass = classId ? await db.collection("kelas").findOne({ id: classId }) : null;
    if (!klass && className) {
      const allClasses = await db.collection("kelas").find({}, { projection: { _id: 0 } }).toArray();
      klass = allClasses.find((item: any) => normalise(item.nama ?? item.namaKelas) === normalise(className)) ?? null;
    }
    const resolvedClassId = String(klass?.id ?? classId);
    const resolvedClassName = String(klass?.nama ?? klass?.namaKelas ?? className);
    const major = normalise(klass?.jurusan ?? profile.jurusan);
    const sameClass = (!!resolvedClassId && String(exam.classId ?? "") === resolvedClassId)
      || (!!resolvedClassName && normalise(exam.className) === normalise(resolvedClassName));
    if (!sameClass || major !== normalise(exam.major)) return NextResponse.json({ error: "Ujian ini bukan untuk kelas atau jurusan akun Anda." }, { status: 403 });
    if (await db.collection("examSubmissions").findOne({ examId: String(examId), studentUserId: session.userId })) return NextResponse.json({ error: "Ujian ini sudah pernah dikumpulkan." }, { status: 409 });
    const now = new Date();
    if (exam.startAt && now < new Date(exam.startAt)) return NextResponse.json({ error: "Ujian belum dimulai." }, { status: 403 });
    if (exam.endAt && now > new Date(exam.endAt)) return NextResponse.json({ error: "Waktu ujian sudah berakhir." }, { status: 403 });
    let earned = 0; let maxAuto = 0; let essayPending = false;
    const safeAnswers: Record<string, number | string> = {};
    for (const q of exam.questions ?? []) {
      const answer = answers[q.id];
      if (q.type === "pg") {
        maxAuto += Number(q.points) || 1;
        const selected = Number(answer);
        if (Number.isInteger(selected) && selected >= 0 && selected < (q.options ?? []).length) safeAnswers[q.id] = selected;
        if (safeAnswers[q.id] === q.correctAnswer) earned += Number(q.points) || 1;
      } else {
        const text = String(answer ?? "").trim();
        safeAnswers[q.id] = text.slice(0, 10000);
        if (text) essayPending = true;
      }
    }
    const row = {
      id: `submission-${randomUUID()}`, examId: String(examId), studentUserId: session.userId,
      studentName: session.nama, classId: String(exam.classId), className: String(exam.className ?? resolvedClassName),
      major: String(exam.major ?? ""), examTitle: String(exam.title ?? ""), answers: safeAnswers,
      score: maxAuto ? Math.round(earned / maxAuto * 100) : 0,
      essayPending, submittedAt: now.toISOString(),
    };
    await db.collection("examSubmissions").insertOne(row);
    return NextResponse.json({ data: { submitted: true, submittedAt: row.submittedAt, essayPending: row.essayPending } }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("POST /api/exams/submit", error);
    return NextResponse.json({ error: "Gagal mengumpulkan jawaban." }, { status: 500 });
  }
}
