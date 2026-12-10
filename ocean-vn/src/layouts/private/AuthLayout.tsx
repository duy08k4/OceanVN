import React from "react";

interface AuthLayoutProps {
  children: React.ReactNode;
}

/**
 * Layout toàn màn hình tối giản dành riêng cho luồng xác thực (Đăng nhập quản trị),
 * loại bỏ hoàn toàn thanh điều hướng và hộp viền thừa để tập trung vào biểu mẫu.
 */
export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="min-h-screen w-full bg-background text-foreground">
      {children}
    </main>
  );
}
