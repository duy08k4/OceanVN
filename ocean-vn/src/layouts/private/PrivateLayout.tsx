import React from "react";

interface PrivateLayoutProps {
  children: React.ReactNode;
}

/**
 * Shell dùng chung cho toàn bộ khu vực riêng tư (xác thực & quản trị Admin),
 * tách biệt khỏi PublicHeader/PublicFooter của website công khai.
 */
export default function PrivateLayout({ children }: PrivateLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-surface text-foreground">
      {children}
    </div>
  );
}
