import type { Metadata, Viewport } from "next";
import "./globals.css";
import ToastHost from "@/components/portal/ToastHost";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export const metadata: Metadata = { title: "EduCN · Learning Management System", description: "EduCN LMS dengan workspace Admin, Guru, Siswa, Kurikulum, dan Kepala Sekolah." };
export default function RootLayout({children}:{children:React.ReactNode}){ return <html lang="id" data-scroll-behavior="smooth"><body>{children}<ToastHost/></body></html>; }
