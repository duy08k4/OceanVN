import React from "react";

/**
 * Layout riêng toàn trang không thanh cuộn cho chế độ bản đồ `/species/map`.
 */
export default function MapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="h-dvh w-screen overflow-hidden bg-background text-foreground">
      <main className="h-full w-full overflow-hidden">{children}</main>
    </div>
  );
}
