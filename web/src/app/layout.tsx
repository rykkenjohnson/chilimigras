import type { Metadata } from "next";
import { EB_Garamond } from "next/font/google";
import Link from "next/link";
import { SiteNav } from "@/components/SiteNav";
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
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={garamond.variable}>
      <body>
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
