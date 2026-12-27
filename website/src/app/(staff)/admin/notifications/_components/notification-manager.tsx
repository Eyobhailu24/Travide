"use client";
import { useTableSearch } from "../../_hooks/use-table-search";
import { useEffect, useState } from "react";
import { Plus, MoreHorizontal, ArrowUpDown, Search, Bell } from "lucide-react";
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
import { NativeSelect, NativeSelectOption } from "./ui/native-select";
import { AnnouncementEditor } from "./announcement-editor";
export function NotificationManager() {
  const { state, change, sort } = useTableState("-created_at");
  const [search, setSearch] = useState(state.q);
  useEffect(() => setSearch(state.q), [state.q]);
  useTableSearch(search, state.q, change);
  const query = useNotifications(state);
  const write = useNotificationWrite();
  const [editor, setEditor] = useState<{ row?: Announcement }>();
  const [preview, setPreview] = useState<Announcement>();
  const [publishing, setPublishing] = useState<Announcement>();
  const [cancelling, setCancelling] = useState<Announcement>();
  const [date, setDate] = useState("");
  const [confirm, setConfirm] = useState(false);
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Notifications</h1>
        <Button onClick={() => setEditor({})}>
          <Plus />
          New announcement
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
            aria-label="Search notifications"
            className="ps-10"
            placeholder="Search notifications…"
            maxLength={120}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </form>
        <NativeSelect
          aria-label="Notification status"
          value={state.status}
          onChange={(e) => change({ status: e.target.value })}
        >
          <NativeSelectOption value="">All statuses</NativeSelectOption>
          {["draft", "scheduled", "published", "cancelled"].map((status) => (
            <NativeSelectOption key={status}>{status}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {query.error && (
        <p role="alert" className="text-sm text-destructive">
          {query.error.message}
          <Button variant="ghost" onClick={() => void query.refetch()}>
            Retry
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
                  label="Message"
                  sort={state.sort}
                  onSort={sort}
                />
              </th>
              <th>
                <SortHeading
                  field="status"
                  label="Status"
                  sort={state.sort}
                  onSort={sort}
                />
              </th>
              <th className="px-4">Audience</th>
              <th className="px-4">Push status</th>
              <th className="px-4">
                <SortHeading
                  field="created_at"
                  label="Created"
                  sort={state.sort}
                  onSort={sort}
                />
              </th>
              <th>
                <span className="sr-only">Actions</span>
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
                  Loading notifications…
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
                  No notifications yet.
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
                    {row.automatic ? "Automatic update" : "Admin announcement"}
                  </p>
                </td>
                <td className="px-4 capitalize text-muted-foreground">
                  {row.status}
                  {row.status === "scheduled" && row.scheduled_at && (
                    <p className="mt-1 text-xs">
                      {new Date(row.scheduled_at).toLocaleString()}
                    </p>
                  )}
                </td>
                <td className="px-4 text-muted-foreground">
                  {row.recipients} recipients
                </td>
                <td className="px-4 text-xs text-muted-foreground">
                  <p>{row.push.provider_accepted ?? 0} provider accepted</p>
                  {Boolean(row.push.failed) && (
                    <p className="mt-1 text-destructive">
                      {row.push.failed} failed
                    </p>
                  )}
                  {Boolean(row.push.unknown) && (
                    <p>{row.push.unknown} unknown</p>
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
                        View details
                      </DropdownMenuItem>
                      {!row.automatic && row.status === "draft" && (
                        <>
                          <DropdownMenuItem onSelect={() => setEditor({ row })}>
                            Edit draft
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => {
                              write.reset();
                              setDate("");
                              setPublishing(row);
                            }}
                          >
                            Publish or schedule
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
                            Cancel announcement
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
            {editor?.row ? "Edit announcement" : "New announcement"}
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
                    {status.replaceAll("_", " ")}
                  </dt>
                  <dd className="mt-1 font-semibold">{count}</dd>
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
            Publish announcement
          </DialogTitle>
          <DialogDescription
            id="publish-description"
            className="mt-3 text-sm text-muted-foreground"
          >
            Every passenger will receive this announcement.
          </DialogDescription>
          <label className="mt-6 grid gap-2 text-sm">
            Schedule (leave empty to send now)
            <Input
              type="datetime-local"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <div className="mt-6 flex justify-end">
            <Button onClick={() => setConfirm(true)}>Review & confirm</Button>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={confirm}
        onOpenChange={setConfirm}
        title={
          date ? "Schedule for all passengers?" : "Send to all passengers?"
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
        title="Cancel announcement?"
        description="It will remain in history and will not be sent."
        pending={write.isPending}
        error={write.error?.message}
        onConfirm={() => {
          if (cancelling)
            write.mutate(
              { path: `/${cancelling.id}`, method: "DELETE" },
              { onSuccess: () => setCancelling(undefined) },
            );
        }}
      />
    </section>
  );
}
