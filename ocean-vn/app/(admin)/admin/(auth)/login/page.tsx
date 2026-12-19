import type { Metadata } from "next";
import AdminLoginPage from "@/src/screens/AdminLogin/AdminLoginPage";

export const metadata: Metadata = {
  title: "Đăng nhập quản trị | SVBVN",
  description:
    "Cổng đăng nhập quản trị nội bộ dành cho ban biên tập dữ liệu Sinh vật biển Việt Nam (SVBVN).",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AppAdminLoginPage() {
  return <AdminLoginPage />;
}
