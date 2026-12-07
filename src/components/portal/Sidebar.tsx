"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, X } from "lucide-react";
import { roleMeta, roleNav, Role } from "@/lib/portal";
import { authKey } from "@/lib/store";

export default function Sidebar({ role, mobileOpen, onClose }: { role: Role; mobileOpen: boolean; onClose: () => void }) {
  const pathname = usePathname(); const router = useRouter();
  const [isHomeroomTeacher, setIsHomeroomTeacher] = useState(false);
  useEffect(() => {
    if (role !== "guru") return;
    let active = true;
    fetch("/api/auth/me", { cache: "no-store", credentials: "include" })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (active) setIsHomeroomTeacher(Boolean(data?.user?.waliKelasId));
      })
      .catch(() => { if (active) setIsHomeroomTeacher(false); });
    return () => { active = false; };
  }, [role]);
  const base = `/${role}`;
  const navigation = roleNav[role].filter((item) => !(role === "guru" && item.href === "kelas" && !isHomeroomTeacher));
  const logout = async () => { try { await fetch("/api/auth/logout", { method: "POST" }); } finally { localStorage.removeItem(authKey); localStorage.removeItem("educn-admin-auth"); router.push("/login"); } };
  return (
    <>
      {mobileOpen && <button className="drawer-backdrop lg:hidden" aria-label="Tutup menu" onClick={onClose} />}
      <aside className={`portal-sidebar ${mobileOpen ? "is-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark school-brand-mark"><Image src="/images/logo-sekolah.png" alt="Logo SMK Citra Negara" width={44} height={44} priority /></div>
          <div><p className="brand-name">EduCN</p><p className="brand-sub">{roleMeta[role].label}</p></div>
          <button className="icon-btn ml-auto lg:hidden" onClick={onClose} aria-label="Tutup"><X /></button>
        </div>
        <div className="role-pill"><span className="role-dot" /> {roleMeta[role].label}</div>
        <nav className="sidebar-nav">
          {navigation.map(({ href, label, icon: Icon }) => {
            const link = href ? `${base}/${href}` : base;
            const active = href ? pathname.startsWith(link) : pathname === base;
            return <Link key={link} href={link} onClick={onClose} className={`sidebar-link ${active ? "active" : ""}`}><Icon /><span>{label}</span></Link>;
          })}
        </nav>
        <div className="sidebar-footer">
          <button className="sidebar-logout" onClick={logout}><LogOut /><span>Keluar dari Akun</span></button>
        </div>
      </aside>
    </>
  );
}
