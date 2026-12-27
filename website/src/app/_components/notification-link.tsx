"use client";
import { useStrings } from "@/i18n/locale-provider";
import { ArrowUpRight } from "lucide-react";
import { Button } from "./ui/button";
export function NotificationLink({ id }: { id?: string }) {
  const { t } = useStrings();
  if (
    !id ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
  )
    return null;
  return (
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
      <p className="text-sm text-muted-foreground">
        {t("Open this update in Travide.")}
      </p>
      <Button asChild className="rounded-full">
        <a href={`travide://notifications/${id}`}>
          {t("Open in app")}
          <ArrowUpRight />
        </a>
      </Button>
    </div>
  );
}
