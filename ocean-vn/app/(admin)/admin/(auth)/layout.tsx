import React from "react";
import AuthLayout from "@/src/layouts/private/AuthLayout";

export default function AppAdminAuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthLayout>{children}</AuthLayout>;
}
