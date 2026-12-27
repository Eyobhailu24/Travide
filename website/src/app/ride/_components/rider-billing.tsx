"use client";

import { useEffect } from "react";
import { CheckCircle2, Ticket } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "@/api/client";
import { usePublicPlan } from "@/app/_hooks/use-public-plan";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";

export function RiderBilling({ reference, active, am = false }: { reference?: string; active?: boolean; am?: boolean }) {
  const client = useQueryClient();
  const plan = usePublicPlan();
  const checkout = useMutation({ mutationFn: () => request<{ url: string }>("/api/ride/billing/web-checkout", { method: "POST" }),
    onSuccess: ({ url }) => window.location.assign(url) });
  const verify = useMutation({ mutationFn: () => request<{ state: string }>("/api/ride/billing/web-checkout/verify", {
    method: "POST", body: JSON.stringify({ reference }),
  }), onSuccess: () => void client.invalidateQueries({ queryKey: ["rider-access"] }) });
  const check = verify.mutate;
  useEffect(() => { if (reference) check(); }, [reference, check]);
  return <Card className="page-enter rounded-[1.5rem] border-0 bg-background"><CardHeader><CardTitle className="text-2xl">
    {active ? (am ? "ደንበኝነትዎ ገቢር ነው" : "Subscription active") : (am ? "የትራቫይድ ደንበኝነት" : "Travide subscription")}
  </CardTitle></CardHeader><CardContent className="grid gap-3">
    <div className="grid min-h-44 gap-8 rounded-3xl bg-foreground p-6 text-background"><div className="flex items-center justify-between"><span className="text-2xl font-bold tracking-[-.07em]">travide.</span><Ticket size={26} /></div><div><p className="mb-2 text-[10px] tracking-[.2em]">CITY PASS</p><p className="text-2xl font-semibold">{active ? (am ? "ገቢር" : "Ready when you are.") : plan.data ? plan.data.default_minor / 100 + (am ? " ብር / ወር" : " birr / month") : (am ? "ወርሃዊ ደንበኝነት" : "Monthly access")}</p></div></div>
    <ul className="my-4 grid gap-4">{(am ? ["የታክሲና አውቶቡስ መስመሮች", "የመሳፈሪያ እና ቅያሬ ዝርዝሮች", "የተመዘገቡ ታሪፎችና ሰዓቶች"] : ["Minibus and bus journey search", "Boarding points and transfer details", "Reported fares and service hours"]).map((text) => <li key={text} className="flex items-center gap-3 text-sm"><CheckCircle2 size={20} />{text}</li>)}</ul>
    {!active && <><p className="sr-only">{plan.data
      ? (am ? "በወር " + plan.data.default_minor / 100 + " ብር" : plan.data.default_minor / 100 + " birr per month")
      : (am ? "ወርሃዊ ደንበኝነት" : "Monthly access")}</p>
      <Button className="h-13 rounded-2xl" disabled={!plan.data?.web_enabled || checkout.isPending} onClick={() => checkout.mutate()}>{am ? "ወደ ክፍያ" : "Continue to checkout"}</Button>
      {plan.data && !plan.data.web_enabled && <p className="text-sm text-muted-foreground">{am ? "የድረ ገጽ ክፍያ አሁን አይገኝም።" : "Web checkout is currently unavailable."}</p>}
    </>}
    {reference && !active && <Button variant="outline" disabled={verify.isPending} onClick={() => verify.mutate()}>{am ? "ክፍያውን አረጋግጥ" : "Check payment"}</Button>}
    {(checkout.error || verify.error) && <p role="alert" className="text-sm text-destructive">{checkout.error?.message || verify.error?.message}</p>}
  </CardContent></Card>;
}
