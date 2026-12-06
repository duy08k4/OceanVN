import React from "react";
import MapLayout from "@/src/layouts/map/MapLayout";

export default function AppMapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MapLayout>{children}</MapLayout>;
}
