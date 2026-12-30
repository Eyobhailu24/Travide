"use client";
import { useEffect, useState } from "react";
import { MoreHorizontal, Plus, Search } from "lucide-react";
import { useStrings } from "@/i18n/locale-provider";
import { localize } from "@/i18n/catalog";
import { useTableState } from "../../_hooks/use-table-state";
import { useTableSearch } from "../../_hooks/use-table-search";
import { TablePagination } from "../../_components/table-pagination";
import { SortHeading } from "../../_components/sort-heading";
import { ConfirmAction } from "../../_components/confirm-action";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "../../_components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../_components/ui/dropdown-menu";
import { useResourceTable } from "../../manage/[section]/_hooks/use-management";
import {
  ResourceTable,
  type RowAction,
} from "../../manage/[section]/_components/resource-table";
import type { Row } from "../../manage/[section]/_hooks/use-management";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { SelectField, SelectOption } from "./ui/select";
import { usePlans, usePlanWrite, type Plan } from "../_hooks/use-billing";
import { useValidTablePage } from "../../_hooks/use-valid-table-page";
import { PlanEditor } from "./plan-editor";
export function BillingManager({ canDelete }: { canDelete: boolean }) {
  const { t, locale } = useStrings();
  const [tab, setTab] = useState<"plans" | "subscriptions">("plans");
  const { state, change, sort } = useTableState("-updated_at");
  const [text, setText] = useState(state.q);
  useEffect(() => setText(state.q), [state.q]);
  useTableSearch(text, state.q, change);
  const plans = usePlans({
    ...state,
    sort: [
      "name",
      "default_minor",
      "status",
      "updated_at",
      "created_at",
    ].includes(state.sort.replace(/^-/, ""))
      ? state.sort
      : "-updated_at",
    status: ["draft", "published"].includes(state.status) ? state.status : "",
  });
  const payments = useResourceTable(
    "billing",
    {
      ...state,
      sort: [
        "provider",
        "status",
        "amount_minor",
        "valid_until",
        "updated_at",
      ].includes(state.sort.replace(/^-/, ""))
        ? state.sort
        : "-updated_at",
      status: [
        "pending",
        "active",
        "expired",
        "refunded",
        "failed",
        "cancelled",
      ].includes(state.status)
        ? state.status
        : "",
    },
    tab === "subscriptions",
  );
  const write = usePlanWrite();
  const [editor, setEditor] = useState<{ row?: Plan }>();
  const [command, setCommand] = useState<{
    row: Plan;
    action: "publish" | "default" | "delete";
  }>();
  const [detail, setDetail] = useState<Row>();
  const pending = tab === "plans" ? plans.isFetching : payments.isFetching;
  const page = tab === "plans" ? plans.data : payments.data;
  const error = tab === "plans" ? plans.error : payments.error;
  useValidTablePage(
    state.page,
    (tab === "plans" ? plans.isPlaceholderData : payments.isPlaceholderData)
      ? undefined
      : page?.page,
    change,
  );
  const run = () => {
    if (!command) return;
    const { row, action } = command;
    write.mutate(
      {
        path:
          action === "delete"
            ? `/${row.id}?version=${row.version}`
            : `/${row.id}/${action}`,
        method: action === "delete" ? "DELETE" : "POST",
        body: action === "delete" ? undefined : { version: row.version },
      },
      { onSuccess: () => setCommand(undefined) },
    );
  };
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">
          {t("Billing")}
        </h1>
        <Button onClick={() => setEditor({})}>
          <Plus />
          {t("Create plan")}
        </Button>
      </div>
      <div className="flex gap-2">
        {(["plans", "subscriptions"] as const).map((value) => (
          <Button
            key={value}
            variant={tab === value ? "default" : "ghost"}
            onClick={() => {
              setTab(value);
              change({ page: 1, q: "", status: "", sort: "-updated_at" });
            }}
          >
            {t(value === "plans" ? "Plans" : "Subscriptions & payments")}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <form
          className="relative min-w-48 max-w-md flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            change({ q: text.trim() });
          }}
        >
          <Search className="absolute start-3 top-3 size-4 text-muted-foreground" />
          <Input
            aria-label={t("Search records")}
            placeholder={t("Search records…")}
            className="ps-10"
            value={text}
            maxLength={120}
            onChange={(e) => setText(e.target.value)}
          />
        </form>
        <SelectField
          aria-label={t("Filter status")}
          value={state.status}
          onValueChange={(value) => change({ status: value })}
        >
          <SelectOption value="">{t("All statuses")}</SelectOption>
          {(tab === "plans"
            ? ["draft", "published"]
            : [
                "pending",
                "active",
                "expired",
                "refunded",
                "failed",
                "cancelled",
              ]
          ).map((value) => (
            <SelectOption value={value} key={value}>
              {t(value)}
            </SelectOption>
          ))}
        </SelectField>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
          <Button
            variant="ghost"
            onClick={() =>
              void (tab === "plans" ? plans.refetch() : payments.refetch())
            }
          >
            {t("Retry")}
          </Button>
        </p>
      )}
      {tab === "plans" ? (
        <div className="overflow-x-auto rounded-[22px] bg-background shadow-[var(--panel-shadow)]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                {[
                  { key: "name", label: "Plan" },
                  { key: "default_minor", label: "Monthly price (ETB)" },
                  { key: "status", label: "Status" },
                ].map((col) => (
                  <th key={col.key} className="px-5 py-4">
                    <SortHeading
                      field={col.key}
                      label={t(col.label)}
                      sort={state.sort}
                      onSort={sort}
                    />
                  </th>
                ))}
                <th className="px-5">{t("Checkout")}</th>
                <th>
                  <span className="sr-only">{t("Actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {plans.isPending && (
                <tr>
                  <td
                    colSpan={5}
                    className="h-32 text-center text-muted-foreground"
                  >
                    {t("Loading…")}
                  </td>
                </tr>
              )}
              {plans.data?.items.map((row) => (
                <tr
                  key={row.id}
                  className="border-t border-border/25 hover:bg-card/30"
                >
                  <td className="px-5 py-5 font-medium">
                    {t(localize(row, "name", locale))}
                    {row.is_default && (
                      <p className="mt-1 text-xs font-normal text-muted-foreground">
                        {t("Default plan")}
                      </p>
                    )}
                  </td>
                  <td className="px-5">
                    {new Intl.NumberFormat(locale).format(
                      row.default_minor / 100,
                    )}
                  </td>
                  <td className="px-5 text-muted-foreground">
                    {t(row.status)}
                  </td>
                  <td className="px-5 text-muted-foreground">
                    {t(
                      row.web_enabled
                        ? "Chapa available"
                        : row.chapa_enabled
                          ? "Chapa not configured"
                          : "Chapa disabled",
                    )}
                  </td>
                  <td className="px-4">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={t("Actions")}
                        >
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          disabled={write.isPending}
                          onSelect={() => setEditor({ row })}
                        >
                          {t("Edit plan")}
                        </DropdownMenuItem>
                        {row.status === "draft" && (
                          <DropdownMenuItem
                            onSelect={() => {
                              write.reset();
                              setCommand({ row, action: "publish" });
                            }}
                          >
                            {t("Publish")}
                          </DropdownMenuItem>
                        )}
                        {row.status === "published" && !row.is_default && (
                          <DropdownMenuItem
                            onSelect={() => {
                              write.reset();
                              setCommand({ row, action: "default" });
                            }}
                          >
                            {t("Make default")}
                          </DropdownMenuItem>
                        )}
                        {canDelete && (
                          <DropdownMenuItem
                            disabled={row.is_default}
                            className="text-destructive"
                            onSelect={() => {
                              write.reset();
                              setCommand({ row, action: "delete" });
                            }}
                          >
                            {t("Delete")}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
              {plans.data?.items.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="h-32 text-center text-muted-foreground"
                  >
                    {t("No plans found.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <ResourceTable
          section="billing"
          rows={payments.data?.items ?? []}
          sort={state.sort}
          onSort={sort}
          pending={payments.isPending}
          actions={(row) => [
            { label: "View details", run: () => setDetail(row) },
          ]}
        />
      )}
      {page && (
        <TablePagination
          page={page.page}
          pageCount={page.page_count}
          total={page.total}
          pageSize={page.page_size}
          pending={pending}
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
            {t(editor?.row ? "Edit plan" : "Create plan")}
          </DialogTitle>
          {editor && (
            <PlanEditor
              key={editor.row?.id ?? "new"}
              row={editor.row}
              onSaved={() => setEditor(undefined)}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(detail)}
        onOpenChange={(open) => {
          if (!open) setDetail(undefined);
        }}
      >
        <DialogContent aria-describedby={undefined}>
          <DialogTitle className="text-xl font-semibold">
            {t("Payment details")}
          </DialogTitle>
          {detail && (
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                { key: "account_name", label: "Passenger" },
                { key: "provider", label: "Provider" },
                { key: "status", label: "Status" },
                { key: "payment_reference", label: "Payment reference" },
                { key: "plan_id", label: "Plan" },
                { key: "amount_minor", label: "Amount (ETB)" },
                { key: "valid_until", label: "Valid until" },
                { key: "verified_at", label: "Verified" },
              ].map((field) => (
                <div key={field.key}>
                  <dt className="text-xs text-muted-foreground">
                    {t(field.label)}
                  </dt>
                  <dd className="mt-1 break-all text-sm">
                    {detail[field.key] === null ||
                    detail[field.key] === undefined
                      ? "—"
                      : field.key === "amount_minor"
                        ? new Intl.NumberFormat(locale).format(
                            Number(detail[field.key]) / 100,
                          )
                        : field.key.endsWith("_at") ||
                            field.key === "valid_until"
                          ? new Date(String(detail[field.key])).toLocaleString(
                              locale,
                            )
                          : ["status", "provider"].includes(field.key)
                            ? t(String(detail[field.key]))
                            : String(detail[field.key])}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmAction
        open={Boolean(command)}
        onOpenChange={(open) => {
          if (!open) setCommand(undefined);
        }}
        title={t(
          command?.action === "delete"
            ? "Delete plan?"
            : command?.action === "default"
              ? "Make this the default plan?"
              : "Publish plan?",
        )}
        description={t(
          command?.action === "delete"
            ? "Unused plans are permanently deleted. Payment history is protected."
            : "Existing payments and access dates remain unchanged.",
        )}
        pending={write.isPending}
        error={write.error?.message}
        onConfirm={run}
      />
    </section>
  );
}
