"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/texts/", label: "Texts" },
  { href: "/topics/", label: "Topics" },
  { href: "/learn/", label: "Learn" },
  { href: "/teach/", label: "Teach" },
  { href: "/about/", label: "About" },
];

export function SiteNav() {
  const path = usePathname() ?? "/";
  return (
    <nav aria-label="Main" className="site-nav">
      {LINKS.map(({ href, label }) => {
        const current = (path.endsWith("/") ? path : path + "/").startsWith(href);
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
