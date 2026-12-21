"use client";

import React from "react";
import { usePathname } from "next/navigation";

export default function PublicRouteTransition({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div key={pathname} className="motion-page-fade">
      {children}
    </div>
  );
}
