"use client";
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
  const [title, setTitle] = useState(row?.title ?? "");
  const [titleAm, setTitleAm] = useState(row?.title_am ?? "");
  const [body, setBody] = useState(row?.body ?? "");
  const [bodyAm, setBodyAm] = useState(row?.body_am ?? "");
  const [url, setUrl] = useState(row?.destination_url ?? "");
  const [previewAm, setPreviewAm] = useState(false);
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
            body: {
              title,
              title_am: titleAm,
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
          English title
          <Input
            minLength={2}
            maxLength={120}
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Amharic title
          <Input
            minLength={2}
            maxLength={120}
            required
            value={titleAm}
            onChange={(e) => setTitleAm(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          English message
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
          Amharic message
          <Textarea
            minLength={3}
            maxLength={1000}
            required
            rows={3}
            value={bodyAm}
            onChange={(e) => setBodyAm(e.target.value)}
          />
        </label>
      </div>
      <label className="grid gap-2 text-sm font-medium">
        Link (optional)
        <Input
          type="url"
          maxLength={512}
          placeholder="https://…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </label>
      <div className="rounded-2xl bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <Bell size={14} />
            Passenger preview
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPreviewAm(!previewAm)}
          >
            {previewAm ? "English" : "አማርኛ"}
          </Button>
        </div>
        <p className="font-semibold">
          {(previewAm ? titleAm : title) || "Notification title"}
        </p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
          {(previewAm ? bodyAm : body) || "Your message appears here."}
        </p>
      </div>
      {write.error && (
        <p role="alert" className="text-sm text-destructive">
          {write.error.message}
        </p>
      )}
      <div className="flex justify-end">
        <Button disabled={write.isPending}>Save draft</Button>
      </div>
    </form>
  );
}
