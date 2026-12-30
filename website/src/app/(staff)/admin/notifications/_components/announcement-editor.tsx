"use client";
import { createRequestKey } from "@/api/request-key";
import { useStrings } from "@/i18n/locale-provider";

import { SelectField, SelectOption } from "./ui/select";
import { languages, type Locale } from "@/i18n/catalog";
import { useState } from "react";
import { Bell } from "lucide-react";
import {
  useNotificationWrite,
  type Announcement,
} from "../_hooks/use-notifications";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
export function AnnouncementEditor({
  row,
  onSaved,
}: {
  row?: Announcement;
  onSaved: () => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const [requestKey] = useState(() => createRequestKey());
  const [title, setTitle] = useState(row?.title ?? "");
  const [titleAm, setTitleAm] = useState(row?.title_am ?? "");
  const [titleOm, setTitleOm] = useState(row?.title_om ?? "");
  const [bodyOm, setBodyOm] = useState(row?.body_om ?? "");
  const [body, setBody] = useState(row?.body ?? "");
  const [bodyAm, setBodyAm] = useState(row?.body_am ?? "");
  const [url, setUrl] = useState(row?.destination_url ?? "");
  const [previewLocale, setPreviewLocale] = useState<Locale>(uiLocale);
  const write = useNotificationWrite();
  return (
    <form
      className="mt-6 grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        write.mutate(
          {
            path: row ? `/${row.id}` : "",
            method: row ? "PATCH" : "POST",
            requestKey: row ? undefined : requestKey,
            body: {
              version: row?.version,
              title,
              title_am: titleAm,
              title_om: titleOm,
              body_om: bodyOm,
              body,
              body_am: bodyAm,
              destination_url: url.trim() || null,
            },
          },
          { onSuccess: onSaved },
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">
          {tr("English title")}
          <Input
            minLength={2}
            maxLength={120}
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {tr("Amharic title")}
          <Input
            minLength={2}
            maxLength={120}
            required
            value={titleAm}
            onChange={(e) => setTitleAm(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {tr("English message")}
          <Textarea
            minLength={3}
            maxLength={1000}
            required
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {tr("Amharic message")}
          <Textarea
            minLength={3}
            maxLength={1000}
            required
            rows={3}
            value={bodyAm}
            onChange={(e) => setBodyAm(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {tr("Afaan Oromoo title")}
          <Input
            minLength={2}
            maxLength={120}
            required
            value={titleOm}
            onChange={(e) => setTitleOm(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {tr("Afaan Oromoo message")}
          <Textarea
            minLength={3}
            maxLength={1000}
            rows={3}
            required
            value={bodyOm}
            onChange={(e) => setBodyOm(e.target.value)}
          />
        </label>
      </div>
      <label className="grid gap-2 text-sm font-medium">
        {tr("Link (optional)")}
        <Input
          type="url"
          maxLength={512}
          placeholder={tr("https://…")}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </label>
      <div className="rounded-2xl bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <Bell size={14} />
            {tr("Passenger preview")}
          </span>
          <SelectField
            aria-label={tr("Preview language")}
            value={previewLocale}
            onValueChange={(value) => setPreviewLocale(value as Locale)}
          >
            {languages.map((item) => (
              <SelectOption key={item.value} value={item.value}>
                {item.label}
              </SelectOption>
            ))}
          </SelectField>
        </div>
        <p className="font-semibold">
          {(previewLocale === "om"
            ? titleOm
            : previewLocale === "am"
              ? titleAm
              : title) || tr("Notification title")}
        </p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
          {(previewLocale === "om"
            ? bodyOm
            : previewLocale === "am"
              ? bodyAm
              : body) || tr("Your message appears here.")}
        </p>
      </div>
      {write.error && (
        <p role="alert" className="text-sm text-destructive">
          {write.error.message}
        </p>
      )}
      <div className="flex justify-end">
        <Button disabled={write.isPending}>{tr("Save draft")}</Button>
      </div>
    </form>
  );
}
