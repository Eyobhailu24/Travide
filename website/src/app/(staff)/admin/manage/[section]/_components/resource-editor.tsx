"use client";
import { createRequestKey } from "@/api/request-key";
import { useStrings } from "@/i18n/locale-provider";

import { ApiError } from "@/api/client";
import { useEffect, useState } from "react";
import {
  useManagement,
  useManagementResource,
  useSponsorUpload,
  type Row,
} from "../_hooks/use-management";
import { fields, sections, type Section } from "./sections";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { AppearancePreview } from "./appearance-preview";
import { SelectField, SelectOption } from "./ui/select";
const defaults: Record<string, string> = {
  light_primary: "#141414",
  dark_primary: "#f5f5f5",
  effect: "none",
  default_minor: "10000",
};
const id = (row: Row) => String(row.id ?? row.code ?? row.subcity);
const label = (row: Row) =>
  String(
    row.display_name ??
      row.label ??
      row.title ??
      row.name ??
      row.subcity ??
      row.action ??
      row.provider ??
      row.reason ??
      row.id,
  );

function formValues(section: Section, row?: Row) {
  const flat = { ...row, ...(row?.palette as Row | undefined) };
  return Object.fromEntries(
    (fields[section] ?? []).map((field) => {
      const value =
        field.type === "money"
          ? Number(flat[field.key] ?? defaults[field.key]) / 100
          : flat[field.key];
      if (field.type === "datetime-local" && typeof value === "string") {
        const date = new Date(value);
        return [
          field.key,
          new Date(date.getTime() - date.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16),
        ];
      }
      return [
        field.key,
        Array.isArray(value)
          ? value.join(", ")
          : String(value ?? defaults[field.key] ?? ""),
      ];
    }),
  );
}

export function ResourceEditor({
  section,
  selected,
  onClose,
}: {
  section: Section;
  selected?: Row;
  onClose: () => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  const item = sections[section];
  const [requestKey] = useState(() => createRequestKey());
  const current = useManagementResource(
    `${item.path}/${selected ? id(selected) : ""}`,
    Boolean(
      selected &&
      ["roles", "templates", "sponsors", "appearance"].includes(section),
    ),
  );
  const [values, setValues] = useState<Record<string, string>>(
    formValues(section, selected),
  );
  const { mutate } = useManagement(item.path, null, "", false);
  const plan = useManagementResource("/billing/plan", section === "billing");
  const permissions = useManagementResource(
    "/admin/permissions",
    ["roles", "templates"].includes(section),
  );
  const templates = useManagement(
    "/admin/role-templates",
    null,
    "",
    section === "roles",
  );
  const upload = useSponsorUpload();
  const formFields = fields[section];
  const errors = mutate.error instanceof ApiError ? mutate.error.fields : {};
  const writePending = mutate.isPending || upload.isPending;
  useEffect(() => {
    if (section === "billing" && plan.data)
      setValues(formValues(section, plan.data));
  }, [section, plan.data]);
  useEffect(() => {
    if (current.data) setValues(formValues(section, current.data));
  }, [current.data, section]);
  function select() {
    onClose();
  }
  function save() {
    const body: Row = selected
      ? { version: current.data?.version ?? selected.version }
      : {};
    for (const field of formFields ?? []) {
      if (selected && field.key === "code") continue;
      const value = values[field.key]?.trim();
      body[field.key] =
        field.type === "permissions"
          ? (value
              ?.split(",")
              .map((value) => value.trim())
              .filter(Boolean) ?? [])
          : field.type === "money"
            ? Math.round(Number(value) * 100)
            : field.type === "number"
              ? Number(value)
              : field.type === "datetime-local" && value
                ? new Date(value).toISOString()
                : value || null;
    }
    mutate.mutate(
      {
        path:
          section === "billing"
            ? "/billing/admin/plan"
            : selected
              ? `${item.path}/${id(selected)}`
              : item.path,
        method: selected || section === "billing" ? "PATCH" : "POST",
        body,
        requestKey: selected ? undefined : requestKey,
      },
      { onSuccess: onClose },
    );
  }
  return (
    <div className="pt-4">
      {formFields && (
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          {formFields
            .filter((field) => !(selected && field.key === "code"))
            .map((field) => (
              <label key={field.key} className="grid gap-1 text-sm font-medium">
                {tr(field.title)}
                {field.type === "effect" ? (
                  <SelectField
                    value={values[field.key]}
                    onValueChange={(value) =>
                      setValues({ ...values, [field.key]: value })
                    }
                  >
                    <SelectOption value="none">{tr("None")}</SelectOption>
                    <SelectOption value="snow">{tr("Snow")}</SelectOption>
                    <SelectOption value="leaves">{tr("Leaves")}</SelectOption>
                  </SelectField>
                ) : field.type === "upload" ? (
                  <>
                    <Input
                      type="file"
                      disabled={writePending}
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file)
                          upload.mutate(file, {
                            onSuccess: (asset) =>
                              setValues((previous) => ({
                                ...previous,
                                photo_id: asset.id,
                              })),
                          });
                      }}
                    />
                    {values.photo_id && (
                      <span className="text-muted-foreground">
                        {tr("Image attached")}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={writePending}
                          onClick={() =>
                            setValues((previous) => ({
                              ...previous,
                              photo_id: "",
                            }))
                          }
                        >
                          {tr("Remove image")}
                        </Button>
                      </span>
                    )}
                  </>
                ) : (
                  <Input
                    aria-invalid={Boolean(errors[field.key])}
                    type={
                      field.type === "permissions"
                        ? "text"
                        : field.type === "money"
                          ? "number"
                          : (field.type ?? "text")
                    }
                    step={field.type === "money" ? "0.01" : undefined}
                    min={field.type === "money" ? 1 : undefined}
                    value={values[field.key]}
                    required={!field.optional && field.type !== "permissions"}
                    placeholder={
                      field.type === "permissions"
                        ? tr("Comma-separated permissions")
                        : undefined
                    }
                    onChange={(event) =>
                      setValues({ ...values, [field.key]: event.target.value })
                    }
                  />
                )}
                {errors[field.key] && (
                  <span className="text-xs font-normal text-destructive">
                    {errors[field.key]}
                  </span>
                )}
              </label>
            ))}
          {Array.isArray(permissions.data?.items) && (
            <div className="col-span-full flex flex-wrap gap-2">
              {permissions.data.items.map((permission: string) => (
                <Button
                  type="button"
                  key={permission}
                  size="sm"
                  variant={
                    values.permissions
                      ?.split(",")
                      .map((value) => value.trim())
                      .includes(permission)
                      ? "default"
                      : "outline"
                  }
                  onClick={() =>
                    setValues((previous) => {
                      const set = new Set(
                        previous.permissions
                          ?.split(",")
                          .map((value) => value.trim())
                          .filter(Boolean),
                      );
                      if (set.has(permission)) set.delete(permission);
                      else set.add(permission);
                      return {
                        ...previous,
                        permissions: Array.from(set).join(", "),
                      };
                    })
                  }
                >
                  {permission}
                </Button>
              ))}
            </div>
          )}
          {section === "roles" && !!templates.query.data?.items.length && (
            <div className="col-span-full flex flex-wrap gap-2">
              {templates.query.data.items.map((template) => (
                <Button
                  key={id(template)}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setValues((previous) => ({
                      ...previous,
                      permissions: (template.permissions as string[]).join(
                        ", ",
                      ),
                    }))
                  }
                >
                  {tr("Use")}
                  {label(template)}
                </Button>
              ))}
            </div>
          )}
          {section === "appearance" && (
            <AppearancePreview
              light={values.light_primary}
              dark={values.dark_primary}
              effect={values.effect}
            />
          )}
          <div className="col-span-full flex gap-2">
            {selected && (
              <Button
                type="button"
                variant="ghost"
                disabled={writePending || current.isFetching}
                onClick={() =>
                  void current.refetch().then(() => mutate.reset())
                }
              >
                {tr("Reload latest")}
              </Button>
            )}
            <Button
              disabled={writePending || Boolean(selected && current.isPending)}
            >
              {selected || section === "billing"
                ? tr("Save changes")
                : tr("Create")}
            </Button>
            {selected && (
              <Button type="button" variant="outline" onClick={() => select()}>
                {tr("Reset")}
              </Button>
            )}
            {section === "billing" && plan.data && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setValues(formValues(section, plan.data))}
              >
                {tr("Load current offer")}
              </Button>
            )}
          </div>
        </form>
      )}

      {(mutate.error || upload.error || current.error) && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {tr(
            mutate.error?.message ||
              upload.error?.message ||
              current.error?.message ||
              "",
          )}
        </p>
      )}
    </div>
  );
}
