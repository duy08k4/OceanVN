import type { Metadata } from "next";
import React from "react";
import PrivateLayout from "@/src/layouts/private/PrivateLayout";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function AppPrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PrivateLayout>{children}</PrivateLayout>;
}
