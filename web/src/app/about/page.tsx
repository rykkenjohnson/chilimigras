import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";

const BLURB = "The people, sources, and principles behind chilimigras.";

export const metadata: Metadata = { title: "About", description: BLURB };

export default function Page() {
  return <ComingSoon title="About" blurb={BLURB} />;
}
