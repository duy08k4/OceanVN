import type { Metadata } from "next";
import AdminLoginPage from "@/src/screens/AdminLogin/AdminLoginPage";

export const metadata: Metadata = {
  title: "Đăng nhập quản trị | OceanVN",
  description:
    "Cổng đăng nhập quản trị nội bộ dành cho ban biên tập dữ liệu Sinh vật biển Việt Nam (OceanVN).",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AppAdminLoginPage() {
  return <AdminLoginPage />;
}
