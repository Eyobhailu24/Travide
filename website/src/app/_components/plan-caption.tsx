"use client";
import { useStrings } from "@/i18n/locale-provider";

import { usePublicPlan } from "../_hooks/use-public-plan";

export function PlanCaption({ am }: { am: boolean }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const price = usePublicPlan().data?.default_minor;
  return (
    <p className="mt-3 text-sm text-muted-foreground">
      {tr("7-day free trial")}
      {price !== undefined &&
        " · " +
          tr("Default monthly plan: {price} birr", { price: price / 100 })}
      <span className="mt-1 block">
        {tr("Your app store shows the final price before purchase.")}
      </span>
    </p>
  );
}
