import type { Metadata } from "next";
import EnClientPage from "../en-client-page";

const EN_TITLE = "Do We Like Each Other? | dwelike";
const EN_DESCRIPTION =
  "Just enter your profile to diagnose whether your feelings are mutual. A free love diagnosis app. Before you make a move, find out in 3 minutes.";

export const metadata: Metadata = {
  title: {
    absolute: EN_TITLE,
  },
  description: EN_DESCRIPTION,
  alternates: {
    canonical: "/en",
    languages: {
      "ja-JP": "/ja",
      "en-US": "/en",
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/en",
    siteName: "dwelike",
    title: EN_TITLE,
    description: EN_DESCRIPTION,
    images: [
      {
        url: "/ogp-en.png",
        width: 1200,
        height: 630,
        alt: "Do We Like Each Other?",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: EN_TITLE,
    description: EN_DESCRIPTION,
    images: ["/ogp-en.png"],
  },
};

export default function EnPage() {
  return <EnClientPage />;
}
