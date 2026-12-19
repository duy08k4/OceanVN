import React from "react";
import AdminLayout from "@/src/layouts/private/AdminLayout";

export default function AppAdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminLayout>{children}</AdminLayout>;
}
