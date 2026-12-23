import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";

const BLURB = "Introductions to the histories and ideas behind the texts.";

export const metadata: Metadata = { title: "Topics", description: BLURB };

export default function Page() {
  return <ComingSoon title="Topics" blurb={BLURB} />;
}
