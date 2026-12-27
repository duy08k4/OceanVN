import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import AppQueryProvider from "@/src/components/AppQueryProvider";
import { getMetadataBase } from "@/src/lib/siteUrl";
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

const DEFAULT_TITLE = "Sinh Vật Biển Việt Nam";
const DEFAULT_DESCRIPTION =
  "Nền tảng cung cấp dữ liệu mở miễn phí về sinh vật biển Việt Nam dành cho cộng đồng và nghiên cứu khoa học.";

export const metadata: Metadata = {
  metadataBase: getMetadataBase(),
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  verification: {
    google: "NFV9G6dcM33MB15CLOyqsIG8lN2tLYqZJD84Iv-FmWY",
  },
  openGraph: {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    siteName: "SVBVN — Sinh Vật Biển Việt Nam",
    locale: "vi_VN",
    type: "website",
    images: [
      {
        url: "/OceanVN.png",
        alt: "Logo SVBVN — Sinh vật biển Việt Nam",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: ["/OceanVN.png"],
  },
  icons: {
    icon: [{ url: "/OceanVN.png", type: "image/png" }],
    shortcut: ["/OceanVN.png"],
    apple: [{ url: "/OceanVN.png", type: "image/png" }],
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("svbvn-theme");var d=t==="dark"||((!t||t==="system")&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark";}else{document.documentElement.classList.remove("dark");document.documentElement.style.colorScheme="light";}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        <AppQueryProvider>{children}</AppQueryProvider>
      </body>
    </html>
  );
}
