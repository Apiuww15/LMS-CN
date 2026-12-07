import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/mongodb";
import { ObjectId } from "mongodb";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ authenticated: false }, { status: 401 });
  try {
    const db = await getDb();
    const user = await db.collection("users").findOne({ id: session.userId }, { projection: { _id: 0, passwordHash: 0, password: 0 } });
    const rawRole = String(user?.role ?? session.role).trim().toLowerCase();
    const roleAliases: Record<string, string> = {
      admin: "admin", administrator: "admin", "administrator sekolah": "admin",
      guru: "guru", teacher: "guru",
      siswa: "siswa", student: "siswa",
      kurikulum: "kurikulum", curriculum: "kurikulum",
      kepsek: "kepsek", "kepala sekolah": "kepsek", principal: "kepsek",
    };
    const role = roleAliases[rawRole] ?? String(session.role).trim().toLowerCase();
    const profileCollection = role === "guru" ? "guru" : role === "siswa" ? "siswa" : null;
    const profile = profileCollection ? await db.collection(profileCollection).findOne({
      $or: [
        { userId: session.userId },
        { email: session.email },
        { id: session.userId },
        { $expr: { $eq: [{ $toLower: { $ifNull: ["$email", ""] } }, String(session.email ?? "").toLowerCase()] } },
      ],
    }, { projection: { _id: 0, passwordHash: 0, password: 0 } }) : null;
    // Profil Guru/Siswa adalah sumber utama; jika data profil lama belum tersinkron,
    // pulihkan field relasi dari dokumen users agar akun tidak kehilangan penugasan.
    const linkedProfile = { ...(user ?? {}), ...(profile ?? {}) };
    const assignedHomeroomClass = role === "guru"
      ? await db.collection("kelas").findOne({
          $or: [
            { waliUserId: session.userId },
            { waliGuruId: session.userId },
            ...(profile?.id ? [{ waliGuruId: String(profile.id) }] : []),
          ],
        }, { projection: { _id: 0, id: 1, nama: 1, wali: 1 } })
      : null;
    const classId = role === "guru"
      ? String(linkedProfile.waliKelasId ?? assignedHomeroomClass?.id ?? "")
      : String(linkedProfile.kelasId ?? "");
    const className = role === "guru" ? String(linkedProfile.waliKelas ?? "") : String(linkedProfile.kelas ?? "");
    const classDoc = classId ? await db.collection("kelas").findOne({ id: classId }, { projection: { _id: 0 } }) : className ? await db.collection("kelas").findOne({ nama: className }, { projection: { _id: 0 } }) : null;
    const resolvedClassName = String(classDoc?.nama ?? className ?? "");
    const studentCount = classDoc ? await db.collection("siswa").countDocuments({ $or: [{ kelasId: String(classDoc.id) }, { kelas: resolvedClassName }] }) : 0;
    const rawAssignments = Array.isArray(profile?.teachingAssignments) && profile.teachingAssignments.length
      ? profile.teachingAssignments
      : Array.isArray(user?.teachingAssignments) ? user.teachingAssignments : [];
    const [allClasses, allSubjects] = role === "guru"
      ? await Promise.all([
          db.collection("kelas").find({}, { projection: { _id: 0, id: 1, nama: 1, namaKelas: 1, tingkat: 1, jurusan: 1 } }).toArray(),
          db.collection("mapel").find({}, { projection: { _id: 0, id: 1, nama: 1, kode: 1 } }).toArray(),
        ])
      : [[], []];
    // Data lama kadang menyimpan nama kelas/mapel pada field relasi.
    // Ubah ke ID resmi saat dibaca agar filter dan halaman guru tidak kosong.
    const teachingAssignments = rawAssignments.map((a:any) => {
      const rawMapel = String(a?.mapelId ?? a?.mapel ?? "");
      const subject = allSubjects.find((m:any) => String(m.id) === rawMapel || String(m.nama ?? "").trim().toLowerCase() === rawMapel.trim().toLowerCase());
      const rawClassIds = Array.isArray(a?.kelasIds) ? a.kelasIds.map((id:any)=>String(id)) : a?.kelasId ? [String(a.kelasId)] : [];
      const kelasIds = rawClassIds.map((rawId:string) => {
        const found = allClasses.find((c:any) => String(c.id) === rawId || String(c.nama ?? c.namaKelas ?? "").trim().toLowerCase() === rawId.trim().toLowerCase());
        return found ? String(found.id) : "";
      }).filter(Boolean);
      return { mapelId: String(subject?.id ?? rawMapel), kelasIds };
    }).filter((a:any)=>a.mapelId && a.kelasIds.length);
    const profileMapelIds = Array.isArray(linkedProfile.mapelIds) ? linkedProfile.mapelIds.map(String) : (linkedProfile.mapelId ? [String(linkedProfile.mapelId)] : []);
    const mapelIds = role === "guru" && teachingAssignments.length
      ? [...new Set(teachingAssignments.map((a:any)=>a.mapelId))]
      : profileMapelIds;
    const mapelOptions = role === "guru"
      ? allSubjects.filter((m:any)=>mapelIds.includes(String(m.id)))
      : [];
    const assignedClassIds = role === "guru" ? [...new Set(teachingAssignments.flatMap((a:any)=>a.kelasIds))] : [];
    const classOptions = role === "guru"
      ? allClasses.filter((c:any)=>assignedClassIds.includes(String(c.id)))
      : [];
    // Guru perlu melihat pilihan guru pengampu yang benar-benar ditugaskan
    // pada mapel + kelas yang boleh diajar akun ini. Jangan membuka seluruh koleksi guru.
    const teacherOptions = role === "guru" && assignedClassIds.length && mapelIds.length
      ? (await db.collection("guru").find({}, { projection: { _id: 0, id: 1, userId: 1, nama: 1, teachingAssignments: 1 } }).toArray())
          .filter((teacher:any) => Array.isArray(teacher.teachingAssignments) && teacher.teachingAssignments.some((a:any) => mapelIds.includes(String(a.mapelId)) && Array.isArray(a.kelasIds) && a.kelasIds.some((id:any) => assignedClassIds.includes(String(id)))))
      : [];
    return NextResponse.json({ authenticated: true, user: {
      ...session, ...(user ?? {}), ...(role === "guru" ? {
        teachingAssignments,
        mapelIds,
        waliKelasId: String(classId || linkedProfile.waliKelasId || ""),
        waliKelas: String(linkedProfile.waliKelas ?? assignedHomeroomClass?.nama ?? ""),
        nip: String(linkedProfile.nip ?? ""),
      } : {}), role,
      kelasId: String(classDoc?.id ?? classId), kelas: resolvedClassName,
      waliKelasId: role === "guru" ? String(classId) : String(profile?.waliKelasId ?? user?.waliKelasId ?? ""),
      guruProfileId: String(profile?.id ?? ""),
      jurusan: String(classDoc?.jurusan ?? profile?.jurusan ?? user?.jurusan ?? ""),
      waliKelas: String(classDoc?.wali ?? (role === "guru" ? profile?.nama ?? session.nama : "")),
      jumlahSiswa: Number(studentCount),
      mapelIds, mapelOptions, teachingAssignments, classOptions, teacherOptions,
      avatarFileId: String(user?.avatarFileId ?? profile?.avatarFileId ?? ""),
    } });
  } catch (error) {
    console.error("GET /api/auth/me error", error);
    return NextResponse.json({ authenticated: true, user: session });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Belum login." }, { status: 401 });
    const body = await request.json() as { nama?: unknown; telepon?: unknown; avatarFileId?: unknown };
    const nama = String(body.nama ?? "").trim();
    const telepon = String(body.telepon ?? "").trim();
    const avatarFileId = body.avatarFileId === undefined ? undefined : String(body.avatarFileId ?? "").trim();
    if (!nama) return NextResponse.json({ error: "Nama wajib diisi." }, { status: 400 });
    const db = await getDb();
    if (avatarFileId) {
      if (!ObjectId.isValid(avatarFileId)) return NextResponse.json({ error: "File foto profil tidak valid." }, { status: 400 });
      const file = await db.collection("educn_files.files").findOne({ _id: new ObjectId(avatarFileId), "metadata.ownerId": session.userId, "metadata.purpose": "profile" });
      if (!file) return NextResponse.json({ error: "Foto profil tidak ditemukan atau bukan milik akun ini." }, { status: 403 });
    }
    const set: Record<string, unknown> = { nama, telepon };
    if (avatarFileId !== undefined) set.avatarFileId = avatarFileId;
    const result = await db.collection("users").findOneAndUpdate({ id: session.userId }, { $set: set }, { returnDocument: "after", projection: { _id: 0, passwordHash: 0, password: 0 } });
    if (!result) return NextResponse.json({ error: "Profil tidak ditemukan." }, { status: 404 });
    const profileCollection = session.role === "guru" ? "guru" : session.role === "siswa" ? "siswa" : null;
    if (profileCollection) await db.collection(profileCollection).updateOne({ userId: session.userId }, { $set: { nama, telepon, ...(avatarFileId !== undefined ? { avatarFileId } : {}) } });
    return NextResponse.json({ ok: true, user: result });
  } catch (error) {
    console.error("PATCH /api/auth/me error", error);
    return NextResponse.json({ error: "Profil gagal diperbarui." }, { status: 500 });
  }
}
