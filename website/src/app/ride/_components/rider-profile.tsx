"use client";

import { useState } from "react";
import { useRideAccount, type Rider } from "../_hooks/use-ride-account";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";

export function RiderProfile({ profile }: { profile: Rider }) {
  const { update } = useRideAccount();
  const [values, setValues] = useState({ name: profile.display_name, email: profile.email, phone: profile.phone ?? "", locale: profile.locale,
    email_code: "", phone_code: "", password: "", current: "" });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const field = (key: keyof typeof values, type = "text") => <Input aria-label={key} placeholder={key.replace("_", " ")} type={type}
    value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />;
  const post = (endpoint: string, body: object) => update.mutate({ path: `/accounts/me/${endpoint}`, method: "POST", body });
  return <Card><CardHeader><CardTitle>{profile.email_verified && profile.phone_verified ? "Profile" : "Verify your email and phone"}</CardTitle></CardHeader>
    <CardContent className="grid gap-4">
      <div className="grid gap-2">{field("name")}<div className="flex gap-2">
        <Button variant={values.locale === "en" ? "default" : "outline"} onClick={() => setValues({ ...values, locale: "en" })}>English</Button>
        <Button variant={values.locale === "am" ? "default" : "outline"} onClick={() => setValues({ ...values, locale: "am" })}>አማርኛ</Button>
        <Button disabled={update.isPending} onClick={() => update.mutate({ path: "/accounts/me", method: "PATCH", body: { display_name: values.name, locale: values.locale } })}>Save</Button>
      </div></div>
      {(["email", "phone"] as const).map((channel) => <div key={channel} className="grid gap-2 border-t pt-3">
        <p className="text-sm font-medium capitalize">{channel} · {profile[`${channel}_verified`] ? "Verified" : "Unverified"}</p>
        <div className="flex gap-2">{field(channel)}<Button variant="outline" disabled={update.isPending} onClick={() => post("contact-codes", { channel, [channel]: values[channel] })}>Send code</Button></div>
        <div className="flex gap-2">{field(`${channel}_code`)}<Button disabled={update.isPending} onClick={() => post("verify-contact", { channel, code: values[`${channel}_code`] })}>Verify</Button></div>
      </div>)}
      <div className="grid gap-2 border-t pt-3"><p className="text-sm font-medium">Change password</p>{field("current", "password")}{field("password", "password")}
        <Button variant="outline" onClick={() => post("password", { current_password: values.current, password: values.password })}>Change password</Button></div>
      {update.error && <p role="alert" className="text-sm text-destructive">{update.error.message}</p>}
      {update.isSuccess && <p role="status" className="text-sm text-muted-foreground">Request completed.</p>}
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => update.mutate({ path: "/auth/logout", method: "POST" })}>Sign out</Button>
        {confirmDelete ? <Button variant="destructive" onClick={() => update.mutate({ path: "/accounts/me", method: "DELETE" })}>Confirm deletion</Button>
          : <Button variant="ghost" onClick={() => setConfirmDelete(true)}>Delete account</Button>}
      </div>
    </CardContent>
  </Card>;
}
