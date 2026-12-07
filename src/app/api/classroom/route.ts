import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
    if (!["siswa", "guru"].includes(session.role)) return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    const db = await getDb();
    const profileCollection = session.role === "siswa" ? "siswa" : "guru";
    const profile = await db.collection(profileCollection).findOne({ $or: [{ userId: session.userId }, { email: session.email }, { id: session.userId }] });
    if (!profile) return NextResponse.json({ data: { class: null, students: [] } });
    let klass: any = null;
    if (session.role === "siswa") {
      klass = await db.collection("kelas").findOne({ $or: [...(profile.kelasId ? [{ id: String(profile.kelasId) }, { nama: String(profile.kelasId) }, { namaKelas: String(profile.kelasId) }] : []), ...(profile.kelas ? [{ nama: String(profile.kelas) }, { namaKelas: String(profile.kelas) }] : [])] });
    } else {
      const waliId = String(profile.waliKelasId ?? "");
      klass = waliId ? await db.collection("kelas").findOne({ id: waliId }) : await db.collection("kelas").findOne({ $or: [{ waliUserId: session.userId }, { waliGuruId: String(profile.id ?? "") }, { waliGuruId: session.userId }] });
    }
    if (!klass) return NextResponse.json({ data: { class: null, students: [] } }, { headers: { "Cache-Control": "no-store" } });
    const classId = String(klass.id ?? "");
    const className = String(klass.nama ?? klass.namaKelas ?? "");
    const docs = await db.collection("siswa").find({ $or: [{ kelasId: classId }, { kelas: className }] }, { projection: { _id: 0, id: 1, nama: 1, nis: 1, jabatanKelas: 1, status: 1 } }).sort({ nama: 1 }).toArray();
    return NextResponse.json({ data: { class: { id: classId, nama: className, tingkat: klass.tingkat, jurusan: klass.jurusan, wali: klass.wali ?? session.nama, jumlah: docs.length }, students: docs } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/classroom", error);
    return NextResponse.json({ error: "Gagal memuat data ruang kelas." }, { status: 500 });
  }
}
