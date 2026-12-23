import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";

const BLURB = "Curricula, lesson plans, and tools for teaching the classics.";

export const metadata: Metadata = { title: "Teach", description: BLURB };

export default function Page() {
  return <ComingSoon title="Teach" blurb={BLURB} />;
}
