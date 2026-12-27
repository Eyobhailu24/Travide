"use client";

import { useState } from "react";
import { CheckCircle2, Globe, LockKeyhole, UserRound } from "lucide-react";
import { useRideAccount, type Rider } from "../_hooks/use-ride-account";
import { ThemeControl } from "@/app/_components/theme-control";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "./ui/accordion";

export function RiderProfile({ profile }: { profile: Rider }) {
  const { update } = useRideAccount();
  const am = profile.locale === "am";
  const [values, setValues] = useState({ name: profile.display_name, email: profile.email, phone: profile.phone ?? "", locale: profile.locale,
    email_code: "", phone_code: "", password: "", current: "" });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const labels = { name: am ? "ስም" : "Display name", email: am ? "ኢሜይል" : "Email address", phone: am ? "ስልክ" : "Phone",
    email_code: am ? "የኢሜይል ኮድ" : "Email code", phone_code: am ? "የስልክ ኮድ" : "SMS code",
    password: am ? "አዲስ የይለፍ ቃል" : "New password", current: am ? "የአሁኑ የይለፍ ቃል" : "Current password", locale: "Language" };
  const field = (key: keyof typeof values, type = "text") => <Input aria-label={labels[key]} placeholder={labels[key]} type={type}
    value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />;
  const post = (endpoint: string, body: object) => update.mutate({ path: "/accounts/me/" + endpoint, method: "POST", body });
  return <section className="page-enter grid gap-4">
    <div className="mb-3 flex items-center gap-4"><span className="grid size-18 shrink-0 place-items-center rounded-3xl bg-card text-3xl font-semibold">{profile.display_name.slice(0, 1).toUpperCase()}</span><div><h1 className="text-2xl font-semibold tracking-tight">{profile.display_name}</h1><p className="mt-1 text-sm text-muted-foreground">{profile.email}</p></div></div>
    <Accordion type="single" collapsible defaultValue={!profile.email_verified || !profile.phone_verified ? "contacts" : undefined} className="grid gap-3">
      <AccordionItem value="details"><AccordionTrigger><span className="flex items-center gap-3"><UserRound size={20} />{am ? "የግል መረጃ" : "Personal details"}</span></AccordionTrigger><AccordionContent>
        {field("name")}<Button disabled={update.isPending} className="h-12 rounded-xl" onClick={() => update.mutate({ path: "/accounts/me", method: "PATCH", body: { display_name: values.name, locale: values.locale } })}>{am ? "አስቀምጥ" : "Save details"}</Button>
      </AccordionContent></AccordionItem>
      <AccordionItem value="appearance"><AccordionTrigger><span className="flex items-center gap-3"><Globe size={20} />{am ? "ገጽታና ቋንቋ" : "Appearance & language"}</span></AccordionTrigger><AccordionContent>
        <ThemeControl am={am} /><div className="flex gap-2"><Button variant={values.locale === "en" ? "default" : "outline"} onClick={() => setValues({ ...values, locale: "en" })}>English</Button><Button variant={values.locale === "am" ? "default" : "outline"} onClick={() => setValues({ ...values, locale: "am" })}>አማርኛ</Button></div>
        <Button disabled={update.isPending} className="h-12 rounded-xl" onClick={() => update.mutate({ path: "/accounts/me", method: "PATCH", body: { display_name: values.name, locale: values.locale } })}>{am ? "አስቀምጥ" : "Save preferences"}</Button>
      </AccordionContent></AccordionItem>
      <AccordionItem value="contacts"><AccordionTrigger><span className="flex items-center gap-3"><CheckCircle2 size={20} />{am ? "ኢሜይልና ስልክ" : "Email & phone verification"}</span></AccordionTrigger><AccordionContent>
        {(["email", "phone"] as const).map((channel) => <div key={channel} className="grid gap-3 border-t border-border py-3">
          <p className="text-xs font-medium">{labels[channel]} · {profile[(channel + "_verified") as "email_verified" | "phone_verified"] ? (am ? "የተረጋገጠ" : "Verified") : (am ? "ማረጋገጫ ያስፈልጋል" : "Verification needed")}</p>
          <div className="flex gap-2">{field(channel, channel === "email" ? "email" : "tel")}<Button variant="outline" className="h-13 rounded-xl" disabled={update.isPending} onClick={() => post("contact-codes", { channel, [channel]: values[channel] })}>{am ? "ኮድ ላክ" : "Send code"}</Button></div>
          <div className="flex gap-2">{field((channel + "_code") as "email_code" | "phone_code")}<Button className="h-13 rounded-xl" disabled={update.isPending} onClick={() => post("verify-contact", { channel, code: values[(channel + "_code") as "email_code" | "phone_code"] })}>{am ? "አረጋግጥ" : "Verify"}</Button></div>
        </div>)}
      </AccordionContent></AccordionItem>
      <AccordionItem value="password"><AccordionTrigger><span className="flex items-center gap-3"><LockKeyhole size={20} />{am ? "የይለፍ ቃል" : "Password & security"}</span></AccordionTrigger><AccordionContent>
        {field("current", "password")}{field("password", "password")}<Button disabled={update.isPending} className="h-12 rounded-xl" onClick={() => post("password", { current_password: values.current, password: values.password })}>{am ? "የይለፍ ቃል ቀይር" : "Update password"}</Button>
      </AccordionContent></AccordionItem>
    </Accordion>
    {update.error && <p role="alert" className="text-sm text-destructive">{update.error.message}</p>}
    {update.isSuccess && <p role="status" className="text-sm text-muted-foreground">{am ? "ተጠናቋል።" : "Saved."}</p>}
    <Button variant="outline" className="mt-3 h-12 rounded-xl" disabled={update.isPending} onClick={() => update.mutate({ path: "/auth/logout", method: "POST" })}>{am ? "ውጣ" : "Sign out"}</Button>
    {confirmDelete ? <div className="flex flex-wrap gap-2"><Button variant="destructive" disabled={update.isPending} onClick={() => update.mutate({ path: "/accounts/me", method: "DELETE" })}>{am ? "መለያውን ሰርዝ" : "Confirm account deletion"}</Button><Button variant="ghost" onClick={() => setConfirmDelete(false)}>{am ? "ሰርዝ" : "Cancel"}</Button></div>
      : <Button variant="ghost" disabled={update.isPending} className="text-muted-foreground" onClick={() => setConfirmDelete(true)}>{am ? "መለያ ሰርዝ" : "Delete account"}</Button>}
  </section>;
}
