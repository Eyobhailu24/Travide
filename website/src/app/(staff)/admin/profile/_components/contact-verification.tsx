"use client";
import { useStrings } from "@/i18n/locale-provider";

import { useState } from "react";
import { Check } from "lucide-react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { useProfileWrite, type ProfileData } from "../_hooks/use-profile";
export function ContactVerification({ profile }: { profile: ProfileData }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [codes, setCodes] = useState({ email: "", phone: "" });
  const [sent, setSent] = useState({ email: false, phone: false });
  const write = useProfileWrite();
  return (
    <div className="grid max-w-xl gap-7">
      {(["email", "phone"] as const).map((channel) => (
        <div key={channel} className="grid gap-3">
          <label
            htmlFor={channel}
            className="flex items-center gap-2 text-sm font-medium"
          >
            {channel === "email" ? tr("Email address") : tr("Phone number")}
            {profile[
              channel === "email" ? "email_verified" : "phone_verified"
            ] &&
              (channel === "email"
                ? email.trim().toLowerCase() === profile.email.toLowerCase()
                : phone.trim() === profile.phone) && <Check size={15} />}
          </label>
          <Input
            id={channel}
            type={channel === "email" ? "email" : "tel"}
            autoComplete={channel === "email" ? "email" : "tel"}
            value={channel === "email" ? email : phone}
            onChange={(e) => {
              channel === "email"
                ? setEmail(e.target.value)
                : setPhone(e.target.value);
              setSent({ ...sent, [channel]: false });
            }}
          />
          <div>
            <Button
              variant="outline"
              disabled={
                write.isPending ||
                !(channel === "email" ? email.trim() : phone.trim())
              }
              onClick={() =>
                write.mutate(
                  {
                    path: "/contact-codes",
                    body: {
                      channel,
                      [channel]:
                        channel === "email" ? email.trim() : phone.trim(),
                    },
                  },
                  { onSuccess: () => setSent({ ...sent, [channel]: true }) },
                )
              }
            >
              {sent[channel] ? tr("Resend code") : tr("Send code")}
            </Button>
          </div>
          {sent[channel] && (
            <form
              className="flex gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                write.mutate(
                  {
                    path: "/verify-contact",
                    body: { channel, code: codes[channel] },
                  },
                  { onSuccess: () => setSent({ ...sent, [channel]: false }) },
                );
              }}
            >
              <Input
                aria-label={`${channel} verification code`}
                autoComplete="one-time-code"
                inputMode="numeric"
                placeholder={tr("6-digit code")}
                required
                pattern="[0-9]{6}"
                maxLength={6}
                value={codes[channel]}
                onChange={(e) =>
                  setCodes({
                    ...codes,
                    [channel]: e.target.value.replace(/\D/g, ""),
                  })
                }
              />
              <Button disabled={write.isPending}>{tr("Verify")}</Button>
            </form>
          )}
        </div>
      ))}
      {write.error && (
        <p role="alert" className="text-sm text-destructive">
          {write.error.message}
        </p>
      )}
      {write.isSuccess && (
        <p role="status" className="text-sm text-muted-foreground">
          {tr("Updated.")}
        </p>
      )}
    </div>
  );
}
