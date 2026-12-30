"use client";
import { useValidTablePage } from "../../../_hooks/use-valid-table-page";
import { useStrings } from "@/i18n/locale-provider";

import { useTableSearch } from "../../../_hooks/use-table-search";
import { useEffect, useState } from "react";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import {
  useManagement,
  useResourceTable,
  useManagementResource,
  type Row,
} from "../_hooks/use-management";
import { sections, fields, type Section } from "./sections";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { SelectField, SelectOption } from "./ui/select";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "../../../_components/ui/dialog";
import { ConfirmAction } from "../../../_components/confirm-action";
import { TablePagination } from "../../../_components/table-pagination";
import { useTableState } from "../../../_hooks/use-table-state";
import {
  ResourceTable,
  resourceId,
  resourceLabel,
  type RowAction,
} from "./resource-table";
import { ResourceEditor } from "./resource-editor";
import { ResourceDetails } from "./resource-details";
import { defaultSort, statuses } from "./resource-columns";
export function Management({
  section,
  canDelete,
}: {
  section: Section;
  canDelete: boolean;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const item = sections[section];
  const { state, change, sort } = useTableState(
    defaultSort[section] ?? "-updated_at",
    section === "reports" ? "open" : section === "terminals" ? "pending" : "",
  );
  const [text, setText] = useState(state.q);
  useEffect(() => setText(state.q), [state.q]);
  useTableSearch(text, state.q, change);
  const [dialog, setDialog] = useState<{
    kind: "edit" | "manage" | "view";
    row?: Row;
  }>();
  const [confirmation, setConfirmation] = useState<{
    row: Row;
    path: string;
    method: string;
    body?: Row;
    title?: string;
    description?: string;
  }>();
  const [note, setNote] = useState("");
  const table = useResourceTable(section, state, section !== "coverage");
  const legacy = useManagement(item.path, null, "", section === "coverage");
  const query = section === "coverage" ? legacy.query : table;
  const mutate = legacy.mutate;
  const current = useManagementResource(
    "/admin/appearance/current",
    section === "appearance",
  );
  useValidTablePage(
    state.page,
    table.isPlaceholderData ? undefined : table.data?.page,
    change,
  );
  function act(path: string, method: string, body?: Row) {
    if (!mutate.isPending) mutate.mutate({ path, method, body });
  }
  function actions(row: Row): RowAction[] {
    const result: RowAction[] = [];
    const recordId = resourceId(row);
    const manage = ["directory", "users", "reports", "terminals"].includes(
      section,
    );
    if (["billing", "audit"].includes(section) || row.built_in === true)
      result.push({
        label: "View details",
        run: () => setDialog({ kind: "view", row }),
      });
    if (
      [
        "directory",
        "users",
        "reports",
        "terminals",
        "roles",
        "templates",
        "sponsors",
        "appearance",
      ].includes(section)
    )
      result.push({
        label: manage ? "View & manage" : "Edit",
        disabled: row.built_in === true || mutate.isPending,
        run: () => setDialog({ kind: manage ? "manage" : "edit", row }),
      });
    if (["sponsors", "appearance"].includes(section) && row.status === "draft")
      result.push({
        label: "Publish",
        disabled: mutate.isPending,
        run: () =>
          act(`${item.path}/${recordId}/publish`, "POST", {
            version: row.version,
          }),
      });
    if (
      section === "appearance" &&
      row.status === "published" &&
      !row.is_active
    )
      result.push({
        label: "Activate now",
        disabled: mutate.isPending,
        run: () =>
          act(`${item.path}/${recordId}/activate`, "POST", {
            version: row.version,
          }),
      });
    if (
      canDelete &&
      [
        "roles",
        "templates",
        "sponsors",
        "appearance",
        "users",
        "directory",
        "reports",
        "terminals",
      ].includes(section) &&
      row.built_in !== true
    ) {
      const path =
        section === "terminals"
          ? `/admin/terminals/${row.terminal_id}?revision_id=${row.id}&version=${row.version}`
          : `${item.path}/${recordId}?version=${row.version}`;
      result.push({
        label: "Delete",
        danger: true,
        disabled: mutate.isPending,
        run: () => {
          mutate.reset();
          setConfirmation({ row, path, method: "DELETE" });
        },
      });
    }
    return result;
  }
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">
          {tr(item.title)}
        </h1>
        {section === "appearance" && (
          <Button
            variant="outline"
            disabled={mutate.isPending || current.isPending || current.isError}
            onClick={() => {
              mutate.reset();
              setConfirmation({
                row: { label: tr("Default appearance") },
                path: "/admin/appearance/reset",
                method: "POST",
                body: {
                  active_id: current.data?.id ?? null,
                  version: current.data?.version ?? null,
                },
                title: tr("Use default appearance?"),
                description: tr(
                  "Current and scheduled presets will become drafts. Saved presets stay available.",
                ),
              });
            }}
          >
            {tr("Use default appearance")}
          </Button>
        )}
        {fields[section] && (
          <Button onClick={() => setDialog({ kind: "edit" })}>
            {section === "billing" ? <SlidersHorizontal /> : <Plus />}
            {section === "billing" ? tr("Store offers") : tr("Create")}
          </Button>
        )}
      </div>
      {section !== "coverage" && (
        <div className="flex flex-wrap items-center gap-3">
          <form
            className="relative min-w-52 max-w-md flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              change({ q: text.trim() });
            }}
          >
            <Search className="absolute start-3 top-3 size-4 text-muted-foreground" />
            <Input
              className="ps-10"
              value={text}
              maxLength={120}
              onChange={(e) => setText(e.target.value)}
              placeholder={tr("Search records…")}
              aria-label={`Search ${tr(item.title)}`}
            />
          </form>
          {statuses[section] && (
            <SelectField
              aria-label={tr("Filter status")}
              value={state.status}
              onValueChange={(value) => change({ status: value })}
            >
              <SelectOption value="">{tr("All statuses")}</SelectOption>
              {statuses[section].map((status) => (
                <SelectOption key={status} value={status}>
                  {tr(status.replaceAll("_", " "))}
                </SelectOption>
              ))}
            </SelectField>
          )}
          {(state.q ||
            state.status ||
            state.mode ||
            state.page > 1 ||
            state.sort !== (defaultSort[section] ?? "-updated_at")) && (
            <Button
              variant="ghost"
              onClick={() => {
                setText("");
                change({
                  q: "",
                  status: "",
                  mode: "",
                  page: 1,
                  sort: defaultSort[section] ?? "-updated_at",
                });
              }}
            >
              {tr("Reset view")}
            </Button>
          )}
        </div>
      )}
      {section === "coverage" && (
        <form
          className="flex flex-wrap gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            act("/admin/coverage/sign-off", "POST", { note });
          }}
        >
          <Input
            className="max-w-lg"
            aria-label={tr("Coverage sign-off note")}
            placeholder={tr("Coverage sign-off note")}
            minLength={10}
            required
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button disabled={note.trim().length < 10 || mutate.isPending}>
            {tr("Record sign-off")}
          </Button>
        </form>
      )}
      {(query.error || mutate.error) && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-2xl bg-background p-4 text-sm text-destructive"
        >
          {query.error?.message || mutate.error?.message}
          <Button variant="ghost" onClick={() => void query.refetch()}>
            {tr("Retry")}
          </Button>
        </div>
      )}
      {mutate.isSuccess && (
        <p role="status" className="text-sm text-muted-foreground">
          {tr("Changes saved.")}
        </p>
      )}
      <ResourceTable
        section={section}
        rows={query.data?.items ?? []}
        sort={state.sort}
        onSort={sort}
        pending={query.isPending}
        actions={actions}
      />
      {section !== "coverage" && table.data && (
        <TablePagination
          page={table.data.page}
          pageCount={table.data.page_count}
          total={table.data.total}
          pageSize={table.data.page_size}
          pending={table.isFetching}
          change={change}
        />
      )}
      <Dialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) setDialog(undefined);
        }}
      >
        <DialogContent aria-describedby="resource-description">
          <DialogTitle className="pe-7 text-xl font-semibold tracking-tight">
            {dialog?.row
              ? resourceLabel(dialog.row)
              : section === "billing"
                ? tr("Store offers")
                : tr("Create {resource}", { resource: tr(item.title) })}
          </DialogTitle>
          <DialogDescription id="resource-description" className="sr-only">
            {tr("Manage")} {tr(item.title)}
          </DialogDescription>
          {dialog?.kind === "view" && dialog.row && (
            <dl className="mt-5 grid gap-4">
              {Object.entries(dialog.row)
                .filter(([, value]) => value !== null)
                .map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs capitalize text-muted-foreground">
                      {tr(key.replaceAll("_", " "))}
                    </dt>
                    <dd className="mt-1 break-words text-sm">
                      {Array.isArray(value)
                        ? value.join(", ")
                        : typeof value === "object"
                          ? JSON.stringify(value)
                          : String(value)}
                    </dd>
                  </div>
                ))}
            </dl>
          )}
          {dialog?.kind === "edit" && (
            <ResourceEditor
              key={dialog.row ? resourceId(dialog.row) : "new"}
              section={section}
              selected={dialog.row}
              onClose={() => setDialog(undefined)}
            />
          )}
          {dialog?.kind === "manage" && dialog.row && (
            <ResourceDetails
              key={resourceId(dialog.row)}
              section={section}
              selected={dialog.row}
              canDelete={canDelete}
              onClose={() => setDialog(undefined)}
              onSelect={(row) => setDialog({ kind: "manage", row })}
            />
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={Boolean(confirmation)}
        onOpenChange={(open) => {
          if (!open) setConfirmation(undefined);
        }}
        title={confirmation?.title ?? tr("Delete this record?")}
        description={
          confirmation?.description ??
          (confirmation
            ? tr(
                "Permanently delete {name}? Linked records will block deletion.",
                { name: resourceLabel(confirmation.row) },
              )
            : "")
        }
        pending={mutate.isPending}
        error={mutate.error?.message}
        onConfirm={() => {
          if (confirmation)
            mutate.mutate(
              {
                path: confirmation.path,
                method: confirmation.method,
                body: confirmation.body,
              },
              { onSuccess: () => setConfirmation(undefined) },
            );
        }}
      />
    </section>
  );
}
