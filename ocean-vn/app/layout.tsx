import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import AppQueryProvider from "@/src/components/AppQueryProvider";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["vietnamese", "latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["vietnamese", "latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sinh Vật Biển Việt Nam",
  description:
    "Nền tảng cung cấp dữ liệu mở miễn phí về sinh vật biển Việt Nam dành cho cộng đồng và nghiên cứu khoa học.",
  icons: {
    icon: [{ url: "/OceanVN.png", type: "image/png" }],
    shortcut: ["/OceanVN.png"],
    apple: [{ url: "/OceanVN.png", type: "image/png" }],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        <AppQueryProvider>{children}</AppQueryProvider>
      </body>
    </html>
  );
}
