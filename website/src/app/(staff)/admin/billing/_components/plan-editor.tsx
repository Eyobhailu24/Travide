"use client";
import { createRequestKey } from "@/api/request-key";
import { useEffect, useState } from "react";
import { useStrings } from "@/i18n/locale-provider";
import { usePlan, usePlanWrite, type Plan } from "../_hooks/use-billing";
import { Switch } from "./ui/switch";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
export function PlanEditor({
  row,
  onSaved,
}: {
  row?: Plan;
  onSaved: () => void;
}) {
  const { t } = useStrings();
  const [requestKey] = useState(() => createRequestKey());
  const detail = usePlan(row?.id);
  const write = usePlanWrite();
  const [name, setName] = useState(row?.name ?? "");
  const [am, setAm] = useState(row?.name_am ?? "");
  const [om, setOm] = useState(row?.name_om ?? "");
  const [amount, setAmount] = useState(
    String((row?.default_minor ?? 10000) / 100),
  );
  const [chapa, setChapa] = useState(row?.chapa_enabled ?? true);
  const [version, setVersion] = useState(row?.version ?? 1);
  const [storeFields, setStoreFields] = useState({
    android_product: row?.android_product ?? "",
    android_offer: row?.android_offer ?? "",
    android_price_label: row?.android_price_label ?? "",
    ios_product: row?.ios_product ?? "",
    ios_price_label: row?.ios_price_label ?? "",
  });
  const apply = (plan: Plan) => {
    setName(plan.name);
    setAm(plan.name_am ?? "");
    setOm(plan.name_om ?? "");
    setAmount(String(plan.default_minor / 100));
    setChapa(plan.chapa_enabled);
    setVersion(plan.version);
    setStoreFields({
      android_product: plan.android_product ?? "",
      android_offer: plan.android_offer ?? "",
      android_price_label: plan.android_price_label ?? "",
      ios_product: plan.ios_product ?? "",
      ios_price_label: plan.ios_price_label ?? "",
    });
  };
  useEffect(() => {
    if (detail.data) apply(detail.data);
  }, [detail.data]);
  return (
    <form
      className="mt-6 grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const minor = Math.round(Number(amount) * 100);
        if (!Number.isFinite(minor) || minor < 100) return;
        write.mutate(
          {
            path: row ? `/${row.id}` : "",
            method: row ? "PATCH" : "POST",
            requestKey: row ? undefined : requestKey,
            body: {
              name,
              name_am: am.trim() || null,
              name_om: om.trim() || null,
              default_minor: minor,
              chapa_enabled: chapa,
              ...(row
                ? {
                    version,
                    ...Object.fromEntries(
                      Object.entries(storeFields).map(([key, value]) => [
                        key,
                        value.trim() || null,
                      ]),
                    ),
                  }
                : {}),
            },
          },
          { onSuccess: onSaved },
        );
      }}
    >
      <label className="grid gap-2 text-sm">
        {t("Plan name")}
        <Input
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm">
          {t("Amharic name")}
          <Input
            maxLength={80}
            value={am}
            onChange={(e) => setAm(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm">
          {t("Afaan Oromoo name")}
          <Input
            maxLength={80}
            value={om}
            onChange={(e) => setOm(e.target.value)}
          />
        </label>
      </div>
      <label className="grid gap-2 text-sm">
        {t("Monthly price (ETB)")}
        <Input
          type="number"
          required
          min="1"
          max="200000"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <div className="flex items-center justify-between rounded-2xl bg-card p-4">
        <label htmlFor="chapa-enabled" className="text-sm font-medium">
          {t("Chapa checkout")}
        </label>
        <Switch
          id="chapa-enabled"
          checked={chapa}
          aria-label={t("Chapa checkout")}
          onCheckedChange={setChapa}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {t("One month of access per verified payment.")}
      </p>
      {row?.id === "monthly" && (
        <details className="rounded-2xl bg-card p-4 text-sm">
          <summary className="cursor-pointer font-medium">
            {t("App store offers")}
          </summary>
          <div className="mt-4 grid gap-4">
            {(
              [
                ["android_product", "Google Play product ID"],
                ["android_offer", "Google Play offer ID"],
                ["android_price_label", "Google Play price label"],
                ["ios_product", "App Store product ID"],
                ["ios_price_label", "App Store price label"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="grid gap-2">
                {t(label)}
                <Input
                  maxLength={key.endsWith("label") ? 60 : 120}
                  value={storeFields[key]}
                  onChange={(event) =>
                    setStoreFields((old) => ({
                      ...old,
                      [key]: event.target.value,
                    }))
                  }
                />
              </label>
            ))}
          </div>
        </details>
      )}
      {(write.error || detail.error) && (
        <p role="alert" className="text-sm text-destructive">
          {write.error?.message ?? detail.error?.message}
        </p>
      )}
      {row && (
        <Button
          type="button"
          variant="ghost"
          disabled={detail.isFetching}
          onClick={() =>
            void detail.refetch().then((result) => {
              if (result.data) {
                apply(result.data);
                write.reset();
              }
            })
          }
        >
          {t("Reload latest")}
        </Button>
      )}
      <Button disabled={write.isPending || Boolean(row && detail.isPending)}>
        {t(row ? "Save changes" : "Create plan")}
      </Button>
    </form>
  );
}
