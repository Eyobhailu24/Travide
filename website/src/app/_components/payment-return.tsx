"use client";
import { useStrings } from "@/i18n/locale-provider";
import { ArrowUpRight } from "lucide-react";
import { Button } from "./ui/button";
export function PaymentReturn({ reference }: { reference?: string }) {
  const { t } = useStrings();
  if (!reference || !/^[a-f0-9]{32}$/.test(reference)) return null;
  return (
    <section className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6">
      <p className="text-sm text-muted-foreground">
        {t("Return to Travide to check your payment.")}
      </p>
      <Button asChild className="rounded-full">
        <a href={`travide://billing/return?reference=${reference}`}>
          {t("Return to Travide")}
          <ArrowUpRight />
        </a>
      </Button>
    </section>
  );
}
