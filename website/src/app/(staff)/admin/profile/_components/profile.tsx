"use client";
import { useStrings } from "@/i18n/locale-provider";

import { useState } from "react";
import { UserRound, ShieldCheck, LockKeyhole, SunMoon } from "lucide-react";
import { useProfile } from "../_hooks/use-profile";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { ThemeControl } from "@/app/_components/theme-control";
import { PersonalDetails } from "./personal-details";
import { ContactVerification } from "./contact-verification";
import { Security } from "./security";
const tabs = [
  { id: "details", label: "Personal details", Icon: UserRound },
  { id: "contacts", label: "Email & phone", Icon: ShieldCheck },
  { id: "security", label: "Security", Icon: LockKeyhole },
  { id: "appearance", label: "Appearance", Icon: SunMoon },
];
export function Profile() {
  const { t: tr, locale: uiLocale } = useStrings();

  const profile = useProfile();
  const [tab, setTab] = useState("details");
  return (
    <section className="space-y-7">
      <h1 className="text-3xl font-semibold tracking-tight">
        {tr("My profile")}
      </h1>
      <div className="grid items-start gap-6 lg:grid-cols-[240px_1fr]">
        <Card className="gap-0 p-3">
          <nav
            aria-label={tr("Profile sections")}
            className="flex flex-wrap gap-1 lg:flex-col"
          >
            {tabs.map(({ id, label, Icon }) => (
              <Button
                key={id}
                variant="ghost"
                aria-current={tab === id ? "page" : undefined}
                className={`justify-start ${tab === id ? "bg-card" : "text-muted-foreground"}`}
                onClick={() => setTab(id)}
              >
                <Icon />
                {tr(label)}
              </Button>
            ))}
          </nav>
        </Card>
        <Card>
          <CardContent className="pt-6">
            {profile.isPending && (
              <p className="text-sm text-muted-foreground">
                {tr("Loading profile…")}
              </p>
            )}
            {profile.error && (
              <p role="alert" className="text-sm text-destructive">
                {profile.error.message}
                <Button variant="ghost" onClick={() => void profile.refetch()}>
                  {tr("Retry")}
                </Button>
              </p>
            )}
            {profile.data && (
              <>
                {tab === "details" && (
                  <PersonalDetails profile={profile.data} />
                )}{" "}
                {tab === "contacts" && (
                  <ContactVerification profile={profile.data} />
                )}{" "}
                {tab === "security" && <Security />}{" "}
                {tab === "appearance" && (
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="font-semibold">{tr("Color theme")}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {tr("Your preference on this browser.")}
                      </p>
                    </div>
                    <ThemeControl />
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
