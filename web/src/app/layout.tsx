import type { Metadata } from "next";
import { EB_Garamond } from "next/font/google";
import Link from "next/link";
import { PreviewGate } from "@/components/PreviewGate";
import { SiteNav } from "@/components/SiteNav";
import { GATE_SCRIPT, PREVIEW } from "@/lib/preview";
import "./globals.css";

// EB Garamond covers Latin and polytonic Greek, so both originals render in one face.
const garamond = EB_Garamond({
  subsets: ["latin", "latin-ext", "greek", "greek-ext"],
  variable: "--font-text",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "chilimigras — classical texts", template: "%s · chilimigras" },
  description:
    "An open archive of classical Greek and Latin texts with public-domain English translations, for teachers, students, and self-taught readers.",
  // Preview builds (served from a subfolder such as /dev/) stay out of search results.
  ...(process.env.NEXT_PUBLIC_BASE_PATH ? { robots: { index: false, follow: false } } : {}),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={garamond.variable} suppressHydrationWarning={PREVIEW}>
      <body>
        {PREVIEW && <script dangerouslySetInnerHTML={{ __html: GATE_SCRIPT }} />}
        {PREVIEW && <PreviewGate />}
        <header className="site-header">
          <div className="wrap site-header-inner">
            <Link href="/" className="brand">
              chilimigras
            </Link>
            <SiteNav />
          </div>
        </header>
        {children}
        <footer className="site-footer">
          <div className="wrap">
            <p>
              Texts and translations from the{" "}
              <a href="https://www.perseus.tufts.edu" rel="noopener">
                Perseus Digital Library
              </a>
              , Tufts University, used under{" "}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener license">
                CC BY-SA 4.0
              </a>
              . English translations are in the US public domain.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
