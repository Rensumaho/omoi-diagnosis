import type { Metadata } from "next";
import JaClientPage from "../ja-client-page";

const JA_TITLE = "両想い診断 | dwelike";
const JA_DESCRIPTION =
  "プロフィールを入力するだけで両想いかどうかを診断。無料で使える恋愛診断アプリ。告白前の準備を、3分で。";

export const metadata: Metadata = {
  title: {
    absolute: JA_TITLE,
  },
  description: JA_DESCRIPTION,
  alternates: {
    canonical: "/ja",
    languages: {
      "ja-JP": "/ja",
      "en-US": "/en",
    },
  },
  openGraph: {
    type: "website",
    locale: "ja_JP",
    url: "/ja",
    siteName: "dwelike",
    title: JA_TITLE,
    description: JA_DESCRIPTION,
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
    title: JA_TITLE,
    description: JA_DESCRIPTION,
    images: ["/ogp-ja.png"],
  },
};

export default function JaPage() {
  return <JaClientPage />;
}
