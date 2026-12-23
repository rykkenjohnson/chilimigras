import type { Metadata } from "next";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata: Metadata = {
  title: "Learn",
  description: "Not just what to think, but how to think.",
};

export default function Page() {
  return (
    <ComingSoon
      title="Learn"
      blurb={
        <>
          Not just what to think, but <em>how</em> to think.
        </>
      }
    />
  );
}
