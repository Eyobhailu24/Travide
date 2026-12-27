"use client";
import { useStrings } from "@/i18n/locale-provider";

import { useState } from "react";
import { SelectField, SelectOption } from "./ui/select";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { useProfileWrite, type ProfileData } from "../_hooks/use-profile";
export function PersonalDetails({ profile }: { profile: ProfileData }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const [name, setName] = useState(profile.display_name);
  const [locale, setLocale] = useState(profile.locale);
  const write = useProfileWrite();
  return (
    <form
      className="grid max-w-xl gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        write.mutate({
          path: "",
          method: "PATCH",
          body: { display_name: name.trim(), locale },
        });
      }}
    >
      <label className="grid gap-2 text-sm font-medium">
        {tr("Full name")}
        <Input
          autoComplete="name"
          minLength={2}
          maxLength={120}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        {tr("Language")}
        <SelectField
          className="h-11 rounded-xl bg-card px-3"
          value={locale}
          onValueChange={(value) => setLocale(value as "en" | "am" | "om")}
        >
          <SelectOption value="om">Afaan Oromoo</SelectOption>
          <SelectOption value="en">{tr("English")}</SelectOption>
          <SelectOption value="am">አማርኛ</SelectOption>
        </SelectField>
      </label>
      <div>
        <Button disabled={write.isPending}>{tr("Save changes")}</Button>
      </div>
      {write.error && (
        <p role="alert" className="text-sm text-destructive">
          {write.error.message}
        </p>
      )}
      {write.isSuccess && (
        <p role="status" className="text-sm text-muted-foreground">
          {tr("Profile saved.")}
        </p>
      )}
    </form>
  );
}
