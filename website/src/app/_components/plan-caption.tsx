"use client";

import { usePublicPlan } from "../_hooks/use-public-plan";

export function PlanCaption({ am }: { am: boolean }) {
  const price = usePublicPlan().data?.default_minor;
  return <p className="mt-3 text-sm text-muted-foreground">
    {am ? "የ7 ቀን ነፃ ሙከራ" : "7-day free trial"}
    {price !== undefined && (am ? " · መደበኛ ወርሃዊ ዋጋ " + price / 100 + " ብር" : " · Default monthly plan " + price / 100 + " birr")}
    <span className="mt-1 block">{am ? "የመጨረሻ ዋጋው ከግዢ በፊት በመተግበሪያ ሱቅዎ ይታያል።" : "Your app store shows the final price before purchase."}</span>
  </p>;
}
