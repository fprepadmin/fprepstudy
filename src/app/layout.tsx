import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Lexend } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { AppShell } from "@/components/AppShell";
import { getSiteUrl, buildOgImageUrl } from "@/lib/seo-fetch";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  variable: "--font-jakarta",
  display: "swap",
});

const lexend = Lexend({
  subsets: ["latin", "vietnamese"],
  variable: "--font-lexend",
  display: "swap",
});

const siteUrl = getSiteUrl();
const defaultOg = buildOgImageUrl({
  title: "FPREP STUDY — Nền tảng Học trực tuyến & Luyện đề",
  subtitle: "Khoá học chất lượng, luyện đề thi trực tuyến và kho học liệu số miễn phí.",
  badge: "FPREP STUDY",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "FPREP STUDY — Nền tảng Khoá học, Luyện đề & Học liệu số",
    template: "%s | FPREP STUDY",
  },
  icons: {
    icon: [
      { url: "/logo-icon.png", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/logo-icon.png",
    apple: "/logo-icon.png",
  },
  description:
    "Hệ thống học trực tuyến hiện đại: khoá học bài bản, luyện đề thi chấm điểm tự động ngay không cần đăng nhập, và kho học liệu số phong phú.",
  keywords: [
    "FPREP STUDY",
    "khoá học trực tuyến",
    "luyện đề thi",
    "học liệu số",
    "thi thử online",
  ],
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: siteUrl,
    siteName: "FPREP STUDY",
    title: "FPREP STUDY — Nền tảng Khoá học, Luyện đề & Học liệu số",
    description:
      "Học trực tuyến, luyện đề thi chấm điểm tự động và khám phá kho học liệu số chất lượng cao.",
    images: [
      {
        url: defaultOg,
        width: 1200,
        height: 630,
        alt: "FPREP STUDY",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "FPREP STUDY — Nền tảng Khoá học, Luyện đề & Học liệu số",
    description:
      "Học trực tuyến, luyện đề thi chấm điểm tự động và khám phá kho học liệu số chất lượng cao.",
    images: [defaultOg],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${jakarta.variable} ${lexend.variable}`} suppressHydrationWarning>
      <body className="min-h-screen antialiased text-slate-900" suppressHydrationWarning>
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
