"use client";

import { usePublicPlan } from "../_hooks/use-public-plan";

export function PlanCaption({ am }: { am: boolean }) {
  const price = usePublicPlan().data?.default_minor;
  return <p className="mt-3 text-sm text-muted-foreground">
    {am ? "የ7 ቀን ነፃ ሙከራ" : "7-day free trial"}
    {price !== undefined && (am ? " · ከዚያ በወር " + price / 100 + " ብር በድረ ገጽ" : " · Then " + price / 100 + " birr per month on web")}
  </p>;
}
