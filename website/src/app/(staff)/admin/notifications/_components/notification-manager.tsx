"use client";
import { useStrings } from "@/i18n/locale-provider";

import { useTableSearch } from "../../_hooks/use-table-search";
import { useEffect, useState } from "react";
import { Plus, MoreHorizontal, ArrowUpDown, Search, Bell } from "lucide-react";
import { useValidTablePage } from "../../_hooks/use-valid-table-page";
import { useTableState } from "../../_hooks/use-table-state";
import { SortHeading } from "../../_components/sort-heading";
import { TablePagination } from "../../_components/table-pagination";
import { ConfirmAction } from "../../_components/confirm-action";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "../../_components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "../../_components/ui/dropdown-menu";
import {
  useNotifications,
  useNotificationWrite,
  type Announcement,
} from "../_hooks/use-notifications";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { SelectField, SelectOption } from "./ui/select";
import { AnnouncementEditor } from "./announcement-editor";
export function NotificationManager({ canDelete }: { canDelete: boolean }) {
  const { t: tr, locale: uiLocale } = useStrings();

  const { state, change, sort } = useTableState("-created_at");
  const [search, setSearch] = useState(state.q);
  useEffect(() => setSearch(state.q), [state.q]);
  useTableSearch(search, state.q, change);
  const query = useNotifications(state);
  useValidTablePage(
    state.page,
    query.isPlaceholderData ? undefined : query.data?.page,
    change,
  );
  const write = useNotificationWrite();
  const [editor, setEditor] = useState<{ row?: Announcement }>();
  const [preview, setPreview] = useState<Announcement>();
  const [publishing, setPublishing] = useState<Announcement>();
  const [deleting, setDeleting] = useState<Announcement>();
  const [cancelling, setCancelling] = useState<Announcement>();
  const [date, setDate] = useState("");
  const [confirm, setConfirm] = useState(false);
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">
          {tr("Notifications")}
        </h1>
        <Button onClick={() => setEditor({})}>
          <Plus />
          {tr("New announcement")}
        </Button>
      </div>
      <div className="flex flex-wrap gap-3">
        <form
          className="relative max-w-md flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            change({ q: search.trim() });
          }}
        >
          <Search className="absolute start-3 top-3 size-4 text-muted-foreground" />
          <Input
            aria-label={tr("Search notifications")}
            className="ps-10"
            placeholder={tr("Search notifications…")}
            maxLength={120}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </form>
        <SelectField
          aria-label={tr("Notification status")}
          value={state.status}
          onValueChange={(value) => change({ status: value })}
        >
          <SelectOption value="">{tr("All statuses")}</SelectOption>
          {["draft", "scheduled", "published", "cancelled"].map((status) => (
            <SelectOption key={status} value={status}>
              {tr(status)}
            </SelectOption>
          ))}
        </SelectField>
      </div>
      {query.error && (
        <p role="alert" className="text-sm text-destructive">
          {query.error.message}
          <Button variant="ghost" onClick={() => void query.refetch()}>
            {tr("Retry")}
          </Button>
        </p>
      )}
      <div className="overflow-x-auto rounded-[22px] bg-background shadow-[var(--panel-shadow)]">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="px-5 py-4">
                <SortHeading
                  field="title"
                  label={tr("Message")}
                  sort={state.sort}
                  onSort={sort}
                />
              </th>
              <th>
                <SortHeading
                  field="status"
                  label={tr("Status")}
                  sort={state.sort}
                  onSort={sort}
                />
              </th>
              <th className="px-4">{tr("Audience")}</th>
              <th className="px-4">{tr("Delivery status")}</th>
              <th className="px-4">
                <SortHeading
                  field="created_at"
                  label={tr("Created")}
                  sort={state.sort}
                  onSort={sort}
                />
              </th>
              <th>
                <span className="sr-only">{tr("Actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {query.isPending && (
              <tr>
                <td
                  colSpan={6}
                  className="h-36 text-center text-muted-foreground"
                >
                  {tr("Loading notifications…")}
                </td>
              </tr>
            )}
            {query.data?.items.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="h-40 text-center text-muted-foreground"
                >
                  <Bell className="mx-auto mb-3 size-6" />
                  {tr("No notifications yet.")}
                </td>
              </tr>
            )}
            {query.data?.items.map((row) => (
              <tr
                key={row.id}
                className="border-t border-border/25 hover:bg-card/30"
              >
                <td className="max-w-md px-5 py-5">
                  <button
                    className="text-start font-medium hover:underline"
                    onClick={() => setPreview(row)}
                  >
                    {row.title}
                  </button>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {tr(
                      row.automatic ? "Automatic update" : "Admin announcement",
                    )}
                  </p>
                </td>
                <td className="px-4 capitalize text-muted-foreground">
                  {tr(row.status)}
                  {row.status === "scheduled" && row.scheduled_at && (
                    <p className="mt-1 text-xs">
                      {new Date(row.scheduled_at).toLocaleString()}
                    </p>
                  )}
                </td>
                <td className="px-4 text-muted-foreground">
                  {row.recipients} {tr("recipients")}
                </td>
                <td className="px-4 text-xs text-muted-foreground">
                  <p>
                    {tr("Push alerts")}: {row.push.provider_accepted ?? 0}{" "}
                    {tr("provider accepted")}
                  </p>
                  <p>
                    {tr("Email alerts")}: {row.email.smtp_accepted ?? 0}{" "}
                    {tr("SMTP accepted")}
                  </p>
                  {Boolean(row.email.failed) && (
                    <p className="text-destructive">
                      {row.email.failed} {tr("email failed")}
                    </p>
                  )}
                  {Boolean(row.push.failed) && (
                    <p className="mt-1 text-destructive">
                      {row.push.failed} {tr("failed")}
                    </p>
                  )}
                  {Boolean(row.push.unknown) && (
                    <p>
                      {row.push.unknown} {tr("unknown")}
                    </p>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 text-muted-foreground">
                  {new Date(row.created_at).toLocaleDateString()}
                </td>
                <td className="px-4">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Actions for ${row.title}`}
                      >
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setPreview(row)}>
                        {tr("View details")}
                      </DropdownMenuItem>
                      {!row.automatic && row.status === "draft" && (
                        <>
                          <DropdownMenuItem onSelect={() => setEditor({ row })}>
                            {tr("Edit draft")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => {
                              write.reset();
                              setDate("");
                              setPublishing(row);
                            }}
                          >
                            {tr("Publish or schedule")}
                          </DropdownMenuItem>
                        </>
                      )}
                      {!row.automatic &&
                        ["draft", "scheduled"].includes(row.status) && (
                          <DropdownMenuItem
                            className="text-destructive"
                            onSelect={() => {
                              write.reset();
                              setCancelling(row);
                            }}
                          >
                            {tr("Cancel announcement")}
                          </DropdownMenuItem>
                        )}
                      {canDelete &&
                        !row.automatic &&
                        row.status !== "published" && (
                          <DropdownMenuItem
                            className="text-destructive"
                            disabled={write.isPending}
                            onSelect={() => {
                              write.reset();
                              setDeleting(row);
                            }}
                          >
                            {tr("Delete")}
                          </DropdownMenuItem>
                        )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {query.data && (
        <TablePagination
          page={query.data.page}
          pageCount={query.data.page_count}
          total={query.data.total}
          pageSize={query.data.page_size}
          pending={query.isFetching}
          change={change}
        />
      )}
      <Dialog
        open={Boolean(editor)}
        onOpenChange={(open) => {
          if (!open) setEditor(undefined);
        }}
      >
        <DialogContent aria-describedby={undefined}>
          <DialogTitle className="text-xl font-semibold">
            {editor?.row ? tr("Edit announcement") : tr("New announcement")}
          </DialogTitle>
          {editor && (
            <AnnouncementEditor
              key={editor.row?.id ?? "new"}
              row={editor.row}
              onSaved={() => setEditor(undefined)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(preview)}
        onOpenChange={(open) => {
          if (!open) setPreview(undefined);
        }}
      >
        <DialogContent aria-describedby={undefined}>
          <DialogTitle className="pe-6 text-xl font-semibold">
            {preview?.title}
          </DialogTitle>
          <div className="mt-5 space-y-5">
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
              {preview?.body}
            </p>
            <h3 className="font-semibold">{preview?.title_am}</h3>
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
              {preview?.body_am}
            </p>
            <h3 className="font-semibold">{preview?.title_om}</h3>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">
              {preview?.body_om}
            </p>
            {preview?.destination_url && (
              <a
                className="break-all text-sm underline"
                href={preview.destination_url}
                target="_blank"
                rel="noreferrer"
              >
                {preview.destination_url}
              </a>
            )}
            <dl className="grid grid-cols-2 gap-3 text-xs">
              {Object.entries(preview?.push ?? {}).map(([status, count]) => (
                <div key={status}>
                  <dt className="text-muted-foreground">
                    {tr(status.replaceAll("_", " "))}
                  </dt>
                  <dd className="mt-1 font-semibold">{count}</dd>
                </div>
              ))}
            </dl>
            <h3 className="text-sm font-semibold">{tr("Email delivery")}</h3>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              {Object.entries(preview?.email ?? {}).map(([status, count]) => (
                <div key={status}>
                  <dt className="text-muted-foreground">
                    {tr(status.replaceAll("_", " "))}
                  </dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(publishing)}
        onOpenChange={(open) => {
          if (!open && !write.isPending) setPublishing(undefined);
        }}
      >
        <DialogContent aria-describedby="publish-description">
          <DialogTitle className="text-xl font-semibold">
            {tr("Publish announcement")}
          </DialogTitle>
          <DialogDescription
            id="publish-description"
            className="mt-3 text-sm text-muted-foreground"
          >
            {tr("Every passenger will receive this announcement.")}
          </DialogDescription>
          <label className="mt-6 grid gap-2 text-sm">
            {tr("Schedule (leave empty to send now)")}
            <Input
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <div className="mt-6 flex justify-end">
            <Button onClick={() => setConfirm(true)}>
              {tr("Review & confirm")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={confirm}
        onOpenChange={setConfirm}
        title={
          date
            ? tr("Schedule for all passengers?")
            : tr("Send to all passengers?")
        }
        description={
          publishing
            ? `${publishing.title}${date ? ` ? ${new Date(date).toLocaleString()}` : " ? Sends immediately"}. Published messages cannot be recalled.`
            : ""
        }
        pending={write.isPending}
        error={write.error?.message}
        onConfirm={() => {
          if (publishing)
            write.mutate(
              {
                path: `/${publishing.id}/publish`,
                body: {
                  version: publishing.version,
                  scheduled_at: date ? new Date(date).toISOString() : null,
                },
              },
              {
                onSuccess: () => {
                  setConfirm(false);
                  setPublishing(undefined);
                },
              },
            );
        }}
      />
      <ConfirmAction
        open={Boolean(cancelling)}
        onOpenChange={(open) => {
          if (!open) setCancelling(undefined);
        }}
        title={tr("Cancel announcement?")}
        description={tr("It will remain in history and will not be sent.")}
        pending={write.isPending}
        error={write.error?.message}
        onConfirm={() => {
          if (cancelling)
            write.mutate(
              {
                path: `/${cancelling.id}/cancel?version=${cancelling.version}`,
                method: "POST",
              },
              { onSuccess: () => setCancelling(undefined) },
            );
        }}
      />
      <ConfirmAction
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined);
        }}
        title={tr("Delete announcement?")}
        description={tr(
          "This deletion is permanent. Delivered messages are protected.",
        )}
        pending={write.isPending}
        error={write.error?.message}
        onConfirm={() => {
          if (deleting)
            write.mutate(
              {
                path: `/${deleting.id}?version=${deleting.version}`,
                method: "DELETE",
              },
              { onSuccess: () => setDeleting(undefined) },
            );
        }}
      />
    </section>
  );
}
