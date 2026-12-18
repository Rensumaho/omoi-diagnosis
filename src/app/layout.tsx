import type { Metadata } from "next";
import Link from "next/link";
import { Dancing_Script, Noto_Serif_JP } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";


const resolveHtmlLang = (value: string | null) => (value === "en" ? "en" : "ja");



const serif = Noto_Serif_JP({ variable: "--omoi-font-serif", weight: ["400", "600"], subsets: ["latin"] });
const script = Dancing_Script({ variable: "--font-script", subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "両想い診断",
    template: "%s | 両想い診断",
  },
  description:
    "プロフィールを入力するだけで両想いかどうかを診断。無料で使える恋愛診断アプリ。告白前の準備を、3分で。",
  openGraph: {
    type: "website",
    locale: "ja_JP",
    siteName: "dwelike",
    images: [
      {
        url: "/ogp-ja.png",
        width: 1200,
        height: 630,
        alt: "両想い診断",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/ogp-ja.png"],
  },
  icons: {
    icon: "/icon.svg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestHeaders = await headers();
  const htmlLang = resolveHtmlLang(requestHeaders.get("x-omoi-lang"));

  return (
    <html lang={htmlLang}>
      <body className={`${serif.variable} ${script.variable} antialiased`}>
        <div className="site-shell">
          <div className="site-main">{children}</div>
          <nav aria-label="Language" className="flex justify-center gap-4 p-4 text-sm">
            <Link href="/ja" lang="ja" aria-current={htmlLang === "ja" ? "page" : undefined}>日本語</Link>
            <Link href="/en" lang="en" aria-current={htmlLang === "en" ? "page" : undefined}>English</Link>
          </nav>
        </div>
      </body>
    </html>
  );
}
