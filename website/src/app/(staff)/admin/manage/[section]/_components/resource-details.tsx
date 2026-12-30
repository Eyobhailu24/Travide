"use client";
import { createRequestKey } from "@/api/request-key";
import { useStrings } from "@/i18n/locale-provider";

import { useState } from "react";
import {
  useManagement,
  useResourceTable,
  useManagementResource,
  type Row,
} from "../_hooks/use-management";
import { sections, type Section } from "./sections";
import { Button } from "./ui/button";
import { SelectField, SelectOption } from "./ui/select";
import { Input } from "./ui/input";
import { Card, CardContent } from "./ui/card";
import { ConfirmAction } from "../../../_components/confirm-action";
const id = (row: Row) => String(row.id ?? row.code);
const label = (row: Row) =>
  String(row.display_name ?? row.name ?? row.reason ?? row.id);
export function ResourceDetails({
  section,
  selected,
  onClose,
  onSelect,
  canDelete,
}: {
  section: Section;
  canDelete: boolean;
  selected: Row;
  onClose: () => void;
  onSelect: (row: Row) => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const item = sections[section];
  const [aux, setAux] = useState("");
  const [requestKey, setRequestKey] = useState(() => createRequestKey());
  const current = useManagementResource(`${item.path}/${id(selected)}`, false);
  const [pendingAction, setPendingAction] = useState<{
    path: string;
    method: string;
    body?: Row;
  }>();
  const { mutate } = useManagement(item.path, null, "", false);
  const aliasLinks = useManagement(
    `/admin/boarding-locations/${id(selected)}/aliases`,
    null,
    "",
    section === "directory",
  );
  const roles = useResourceTable(
    "roles",
    { page: 1, page_size: 100, sort: "label", q: "", status: "", mode: "" },
    section === "users",
  );
  const writePending = mutate.isPending;
  function select() {
    onClose();
  }
  function perform(operation: {
    path: string;
    method: string;
    body?: Row;
    requestKey?: string;
  }) {
    mutate.mutate(operation, {
      onSuccess: (result) => {
        setPendingAction(undefined);
        if (section === "directory") {
          setAux("");
          setRequestKey(createRequestKey());
        }
        if (section === "users" && result) onSelect(result);
        else if (section !== "directory") onClose();
      },
    });
  }
  function action(path: string, method: string, body?: Row) {
    if (writePending) return;
    mutate.reset();
    if (section === "users" && path.includes("/roles/"))
      path += `?version=${selected.version}`;
    const operation = {
      path,
      method,
      body:
        body && ["users", "reports"].includes(section)
          ? { ...body, version: selected.version }
          : body,
      requestKey:
        method === "POST" && path.endsWith("/aliases") ? requestKey : undefined,
    };
    if (method === "DELETE" || body?.active === false)
      setPendingAction(operation);
    else perform(operation);
  }
  return (
    <div className="pt-4">
      {selected && section === "users" && (
        <Card>
          <CardContent className="flex flex-wrap gap-2 pt-6">
            <div className="w-full space-y-3">
              <p className="text-sm text-muted-foreground">
                {String(selected.email)}
              </p>
              <p className="text-sm">
                {tr("Current roles:")}{" "}
                {Array.isArray(selected.roles)
                  ? selected.roles.join(", ")
                  : tr("None")}
              </p>
              <SelectField
                aria-label={tr("Choose role")}
                value={aux}
                onValueChange={(value) => setAux(value)}
              >
                <SelectOption value="">{tr("Choose role")}</SelectOption>
                {roles.data?.items.map((role) => (
                  <SelectOption
                    key={String(role.code)}
                    value={String(role.code)}
                  >
                    {String(role.label)}
                  </SelectOption>
                ))}
              </SelectField>
              {roles.error && (
                <p role="alert" className="text-sm text-destructive">
                  {roles.error.message}
                </p>
              )}
            </div>
            <Button
              disabled={!aux || writePending}
              onClick={() =>
                action(
                  `${item.path}/${id(selected)}/roles/${encodeURIComponent(aux.trim())}`,
                  "PUT",
                )
              }
            >
              {tr("Assign role")}
            </Button>
            <Button
              variant="outline"
              disabled={!aux || writePending}
              onClick={() =>
                action(
                  `${item.path}/${id(selected)}/roles/${encodeURIComponent(aux.trim())}`,
                  "DELETE",
                )
              }
            >
              {tr("Revoke role")}
            </Button>
            <Button
              variant="outline"
              disabled={writePending}
              onClick={() => {
                action(`${item.path}/${id(selected)}`, "PATCH", {
                  active: !selected.active,
                });
              }}
            >
              {selected.active ? tr("Suspend") : tr("Reactivate")}
            </Button>
          </CardContent>
        </Card>
      )}
      {selected && section === "reports" && (
        <Card>
          <CardContent className="grid gap-2 pt-6">
            <Input
              aria-label={tr("Resolution note")}
              placeholder={tr("Resolution note")}
              value={aux}
              onChange={(event) => {
                setAux(event.target.value);
                setRequestKey(createRequestKey());
              }}
            />
            <div className="flex gap-2">
              {(selected.target_kind === "review"
                ? ["resolve", "recheck", "hide-review"]
                : ["resolve", "recheck"]
              ).map((name) => (
                <Button
                  key={name}
                  variant="outline"
                  disabled={aux.trim().length < 3 || writePending}
                  onClick={() =>
                    action(`${item.path}/${id(selected)}/${name}`, "POST", {
                      resolution: aux,
                    })
                  }
                >
                  {name}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      {selected && section === "directory" && (
        <Card>
          <CardContent className="grid gap-2 pt-6">
            <p className="font-medium">
              {label(selected)} {tr("· aliases")}
            </p>
            <Input
              aria-label={tr("Location alias")}
              value={aux}
              onChange={(event) => {
                setAux(event.target.value);
                setRequestKey(createRequestKey());
              }}
            />
            <Button
              disabled={aux.trim().length < 2 || writePending}
              onClick={() =>
                action(`${item.path}/${id(selected)}/aliases`, "POST", {
                  name: aux,
                })
              }
            >
              {tr("Add alias")}
            </Button>
            {aliasLinks.query.data?.items.map((alias) => (
              <div
                key={id(alias)}
                className="flex flex-wrap items-center gap-2"
              >
                <span>{String(alias.name)}</span>
                <Button
                  variant="ghost"
                  disabled={aux.trim().length < 2 || writePending}
                  onClick={() =>
                    action(
                      `${item.path}/${id(selected)}/aliases/${id(alias)}`,
                      "PATCH",
                      { name: aux, version: alias.version },
                    )
                  }
                >
                  {tr("Rename to input")}
                </Button>
                <Button
                  variant="ghost"
                  disabled={!canDelete || writePending}
                  onClick={() =>
                    action(
                      `${item.path}/${id(selected)}/aliases/${id(alias)}?version=${alias.version}`,
                      "DELETE",
                    )
                  }
                >
                  {tr("Delete")}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      {selected && section === "terminals" && (
        <Card>
          <CardContent className="grid gap-3 pt-6">
            <p className="font-semibold">
              {label(selected)} · {String(selected.subcity)}
            </p>
            <p className="text-sm text-muted-foreground">
              {String(selected.landmark)}
            </p>
            <a
              className="text-sm text-primary underline"
              target="_blank"
              rel="noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${selected.latitude},${selected.longitude}`}
            >
              {tr("Open terminal in Google Maps")}
            </a>
            <img
              src={`/api/staff/terminal-photos/${selected.photo_id}`}
              alt={tr("Guider terminal photo")}
              className="max-h-72 rounded object-contain"
            />
            {selected.status === "pending" && (
              <>
                <Input
                  aria-label={tr("Terminal review note")}
                  placeholder={tr("Review note")}
                  value={aux}
                  onChange={(event) => {
                    setAux(event.target.value);
                    setRequestKey(createRequestKey());
                  }}
                />
                <div className="flex gap-2">
                  <Button
                    disabled={writePending}
                    onClick={() => {
                      mutate.mutate(
                        {
                          path: `${item.path}/${id(selected)}/approve`,
                          method: "POST",
                          body: { version: selected.version },
                        },
                        { onSuccess: () => select() },
                      );
                    }}
                  >
                    {tr("Approve terminal")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={writePending || aux.trim().length < 3}
                    onClick={() => {
                      mutate.mutate(
                        {
                          path: `${item.path}/${id(selected)}/request-changes`,
                          method: "POST",
                          body: { version: selected.version, note: aux },
                        },
                        { onSuccess: () => select() },
                      );
                    }}
                  >
                    {tr("Request changes")}
                  </Button>
                </div>
              </>
            )}
            {canDelete && (
              <Button
                variant="destructive"
                onClick={() =>
                  action(
                    `/admin/terminals/${selected.terminal_id}?revision_id=${selected.id}&version=${selected.version}`,
                    "DELETE",
                  )
                }
              >
                {tr("Delete terminal")}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {["users", "reports", "directory"].includes(section) && (
        <Button
          type="button"
          variant="ghost"
          disabled={writePending || current.isFetching}
          onClick={() =>
            void current.refetch().then((result) => {
              if (result.data) {
                onSelect(result.data);
                mutate.reset();
              }
            })
          }
        >
          {tr("Reload record")}
        </Button>
      )}
      {mutate.error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {tr(mutate.error.message)}
        </p>
      )}
      <ConfirmAction
        open={Boolean(pendingAction)}
        onOpenChange={(open) => {
          if (!open) setPendingAction(undefined);
        }}
        title={tr("Confirm this change?")}
        description={
          pendingAction?.method === "DELETE"
            ? tr(
                "This deletion is permanent. Linked records will block deletion.",
              )
            : tr("Confirm the selected change.")
        }
        pending={writePending}
        error={mutate.error?.message}
        onConfirm={() => {
          if (pendingAction) perform(pendingAction);
        }}
      />
    </div>
  );
}
