import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
export const runtime = "nodejs";
export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
    if (session.role !== "guru") return NextResponse.json({ error: "Hanya wali kelas yang dapat mengubah jabatan siswa." }, { status: 403 });
    const { studentId, jabatanKelas } = await request.json();
    const role = String(jabatanKelas ?? "").trim();
    if (!studentId || !role || role.length > 60) return NextResponse.json({ error: "Data jabatan tidak valid." }, { status: 400 });
    const db = await getDb();
    const profile = await db.collection("guru").findOne({ $or: [{ userId: session.userId }, { email: session.email }, { id: session.userId }] });
    const classes = await db.collection("kelas").find({ $or: [{ waliUserId: session.userId }, { waliGuruId: String(profile?.id ?? "") }, { waliGuruId: session.userId }, ...(profile?.waliKelasId ? [{ id: String(profile.waliKelasId) }] : [])] }).toArray();
    const classIds = classes.map(c => String(c.id));
    if (!classIds.length) return NextResponse.json({ error: "Akun ini belum ditetapkan sebagai wali kelas." }, { status: 403 });
    const student = await db.collection("siswa").findOne({ id: String(studentId), $or: [{ kelasId: { $in: classIds } }, { kelas: { $in: classes.map(c => String(c.nama ?? c.namaKelas ?? "")) } }] });
    if (!student) return NextResponse.json({ error: "Siswa tidak ditemukan di kelas perwalian Anda." }, { status: 404 });
    await db.collection("siswa").updateOne({ _id: student._id }, { $set: { jabatanKelas: role } });
    if (student.userId) await db.collection("users").updateOne({ id: String(student.userId) }, { $set: { jabatanKelas: role } });
    return NextResponse.json({ ok: true, jabatanKelas: role });
  } catch (error) {
    console.error("PATCH /api/class-roles", error);
    return NextResponse.json({ error: "Gagal memperbarui jabatan kelas." }, { status: 500 });
  }
}
