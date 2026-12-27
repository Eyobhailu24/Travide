"use client";

import { useState } from "react";
import { useManagement, useManagementResource, useSponsorUpload, type Row } from "../_hooks/use-management";
import { fields, sections, type Section } from "./sections";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { AppearancePreview } from "./appearance-preview";
import { NativeSelect, NativeSelectOption } from "./ui/native-select";

const defaults: Record<string, string> = { light_primary: "#141414", dark_primary: "#f5f5f5", effect: "none", default_minor: "10000" };
const id = (row: Row) => String(row.id ?? row.code ?? row.subcity);
const label = (row: Row) => String(row.display_name ?? row.label ?? row.title ?? row.name ?? row.subcity ?? row.action ?? row.provider ?? row.reason ?? row.id);

function formValues(section: Section, row?: Row) {
  const flat = { ...row, ...(row?.palette as Row | undefined) };
  return Object.fromEntries((fields[section] ?? []).map((field) => {
    const value = flat[field.key];
    if (field.type === "datetime-local" && typeof value === "string") {
      const date = new Date(value);
      return [field.key, new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)];
    }
    return [field.key, Array.isArray(value) ? value.join(", ") : String(value ?? defaults[field.key] ?? "")];
  }));
}

export function Management({ section }: { section: Section }) {
  const item = sections[section];
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [filter, setFilter] = useState(section === "reports" ? "open" : section === "terminals" ? "pending" : "");
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<Row>();
  const [values, setValues] = useState<Record<string, string>>(formValues(section));
  const [aux, setAux] = useState("");
  const [confirm, setConfirm] = useState<string>();
  const { query, mutate } = useManagement(item.path, cursors.at(-1) ?? null, filter);
  const plan = useManagementResource("/billing/plan", section === "billing");
  const permissions = useManagementResource("/admin/permissions", ["roles", "templates"].includes(section));
  const upload = useSponsorUpload();
  const aliasLinks = useManagement(`/admin/boarding-locations/${selected ? id(selected) : "none"}/aliases`, null, "", section === "directory" && Boolean(selected));
  const templates = useManagement("/admin/role-templates", null, "", section === "roles");
  const formFields = fields[section];

  function select(row?: Row) { setSelected(row); setValues(formValues(section, row)); setAux(""); setConfirm(undefined); }
  function save() {
    const body: Row = {};
    for (const field of formFields ?? []) {
      if (selected && field.key === "code") continue;
      const value = values[field.key]?.trim();
      body[field.key] = field.type === "permissions" ? value?.split(",").map((value) => value.trim()).filter(Boolean) ?? [] :
        field.type === "number" ? Number(value) : field.type === "datetime-local" && value ? new Date(value).toISOString() : value || null;
    }
    mutate.mutate({ path: section === "billing" ? "/billing/admin/plan" : selected ? `${item.path}/${id(selected)}` : item.path,
      method: selected || section === "billing" ? "PATCH" : "POST", body }, { onSuccess: () => select() });
  }
  function action(path: string, method: string, body?: Row) { mutate.mutate({ path, method, body }, { onSuccess: () => setConfirm(undefined) }); }
  const writePending = mutate.isPending || upload.isPending;
  return <section className="grid gap-5">
    <h1 className="text-3xl font-semibold tracking-tight">{item.title}</h1>
    {(["users", "directory"].includes(section)) && <form className="flex max-w-md gap-2" onSubmit={(event) => {
      event.preventDefault(); setFilter(text.trim()); setCursors([null]);
    }}><Input value={text} onChange={(event) => setText(event.target.value)} aria-label="Filter" placeholder="Search" /><Button>Search</Button></form>}
    {section === "reports" && <div className="flex flex-wrap gap-2">{["open", "recheck", "resolved"].map((status) =>
      <Button key={status} variant={status === filter ? "default" : "outline"} onClick={() => { setFilter(status); setCursors([null]); }}>{status}</Button>)}</div>}
    {section === "terminals" && <div className="flex flex-wrap gap-2">{["pending", "approved", "changes_requested"].map((status) =>
      <Button key={status} className="capitalize" variant={status === filter ? "default" : "outline"} onClick={() => { setFilter(status); setCursors([null]); select(); }}>
        {status.replaceAll("_", " ")}</Button>)}</div>}
    {section === "coverage" && <div className="flex gap-2"><Input className="max-w-lg" aria-label="Coverage sign-off note" placeholder="Coverage sign-off note" value={aux} onChange={(event) => setAux(event.target.value)} />
      <Button disabled={aux.trim().length < 10 || writePending} onClick={() => action("/admin/coverage/sign-off", "POST", { note: aux })}>Record sign-off</Button></div>}
    {formFields && <Card className="shadow-none"><CardHeader><CardTitle>{section === "billing" ? "Store offers" : selected ? `Edit ${label(selected)}` : "Create"}</CardTitle></CardHeader>
      <CardContent><form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); save(); }}>
        {formFields.filter((field) => !(selected && field.key === "code")).map((field) => <label key={field.key} className="grid gap-1 text-sm font-medium">
          {field.title}
          {field.type === "effect" ? <NativeSelect value={values[field.key]} onChange={(event) => setValues({ ...values, [field.key]: event.target.value })}>
            <NativeSelectOption value="none">None</NativeSelectOption><NativeSelectOption value="snow">Snow</NativeSelectOption><NativeSelectOption value="leaves">Leaves</NativeSelectOption></NativeSelect> : field.type === "upload" ?
            <><Input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) upload.mutate(file, { onSuccess: (asset) => setValues((previous) => ({ ...previous, photo_id: asset.id })) });
            }} />{values.photo_id && <span className="text-muted-foreground">Image attached</span>}</> :
            <Input type={field.type === "permissions" ? "text" : field.type ?? "text"} value={values[field.key]} required={!field.optional && field.type !== "permissions"}
              placeholder={field.type === "permissions" ? "Comma-separated permissions" : undefined} onChange={(event) => setValues({ ...values, [field.key]: event.target.value })} />}
        </label>)}
        {Array.isArray(permissions.data?.items) && <div className="col-span-full flex flex-wrap gap-2">
          {permissions.data.items.map((permission: string) => <Button type="button" key={permission} size="sm" variant={values.permissions?.split(",").map((value) => value.trim()).includes(permission) ? "default" : "outline"}
            onClick={() => setValues((previous) => {
              const set = new Set(previous.permissions?.split(",").map((value) => value.trim()).filter(Boolean));
              if (set.has(permission)) set.delete(permission); else set.add(permission);
              return { ...previous, permissions: Array.from(set).join(", ") };
            })}>{permission}</Button>)}
        </div>}
        {section === "roles" && !!templates.query.data?.items.length && <div className="col-span-full flex flex-wrap gap-2">
          {templates.query.data.items.map((template) => <Button key={id(template)} type="button" variant="outline" size="sm" onClick={() =>
            setValues((previous) => ({ ...previous, permissions: (template.permissions as string[]).join(", ") }))}>Use {label(template)}</Button>)}
        </div>}
        {section === "appearance" && <AppearancePreview light={values.light_primary} dark={values.dark_primary} effect={values.effect} />}
        <div className="col-span-full flex gap-2"><Button disabled={writePending}>{selected || section === "billing" ? "Save changes" : "Create"}</Button>
          {selected && <Button type="button" variant="outline" onClick={() => select()}>Reset</Button>}
          {section === "billing" && plan.data && <Button type="button" variant="outline" onClick={() => setValues(formValues(section, plan.data))}>Load current offer</Button>}
        </div>
      </form></CardContent>
    </Card>}
    {(query.error || mutate.error || upload.error) && <p role="alert" className="text-sm text-destructive">{query.error?.message || mutate.error?.message || upload.error?.message}</p>}
    {mutate.isSuccess && <p role="status" className="text-sm text-muted-foreground">Saved.</p>}
    {selected && section === "users" && <Card><CardContent className="flex flex-wrap gap-2 pt-6">
      <Input className="max-w-56" aria-label="Role code" value={aux} onChange={(event) => setAux(event.target.value)} placeholder="Role code" />
      <Button disabled={!aux || writePending} onClick={() => action(`${item.path}/${id(selected)}/roles/${encodeURIComponent(aux.trim())}`, "PUT")}>Assign role</Button>
      <Button variant="outline" disabled={!aux || writePending} onClick={() => action(`${item.path}/${id(selected)}/roles/${encodeURIComponent(aux.trim())}`, "DELETE")}>Revoke role</Button>
      <Button variant="outline" onClick={() => { action(`${item.path}/${id(selected)}`, "PATCH", { active: !selected.active }); select(); }}>{selected.active ? "Suspend" : "Reactivate"}</Button>
    </CardContent></Card>}
    {selected && section === "reports" && <Card><CardContent className="grid gap-2 pt-6">
      <Input aria-label="Resolution note" placeholder="Resolution note" value={aux} onChange={(event) => setAux(event.target.value)} />
      <div className="flex gap-2">{(selected.target_kind === "review" ? ["resolve", "recheck", "hide-review"] : ["resolve", "recheck"]).map((name) =>
        <Button key={name} variant="outline" disabled={aux.trim().length < 3 || writePending} onClick={() => action(`${item.path}/${id(selected)}/${name}`, "POST", { resolution: aux })}>{name}</Button>)}</div>
    </CardContent></Card>}
    {selected && section === "directory" && <Card><CardContent className="grid gap-2 pt-6">
      <p className="font-medium">{label(selected)} · aliases</p><Input aria-label="Location alias" value={aux} onChange={(event) => setAux(event.target.value)} />
      <Button disabled={aux.trim().length < 2} onClick={() => action(`${item.path}/${id(selected)}/aliases`, "POST", { name: aux })}>Add alias</Button>
      {aliasLinks.query.data?.items.map((alias) => <div key={id(alias)} className="flex flex-wrap items-center gap-2">
        <span>{String(alias.name)}</span><Button variant="ghost" disabled={aux.trim().length < 2} onClick={() => action(`${item.path}/${id(selected)}/aliases/${id(alias)}`, "PATCH", { name: aux })}>Rename to input</Button>
        <Button variant="ghost" onClick={() => action(`${item.path}/${id(selected)}/aliases/${id(alias)}`, "DELETE")}>Remove</Button>
      </div>)}
    </CardContent></Card>}
    {selected && section === "terminals" && <Card><CardContent className="grid gap-3 pt-6">
      <p className="font-semibold">{label(selected)} · {String(selected.subcity)}</p>
      <p className="text-sm text-muted-foreground">{String(selected.landmark)}</p>
      <a className="text-sm text-primary underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${selected.latitude},${selected.longitude}`}>Open terminal in Google Maps</a>
      <img src={`/api/staff/terminal-photos/${selected.photo_id}`} alt="Guider terminal photo" className="max-h-72 rounded object-contain" />
      {selected.status === "pending" && <><Input aria-label="Terminal review note" placeholder="Review note" value={aux} onChange={(event) => setAux(event.target.value)} />
      <div className="flex gap-2"><Button disabled={writePending} onClick={() => {
        mutate.mutate({ path: `${item.path}/${id(selected)}/approve`, method: "POST", body: { version: selected.version } }, { onSuccess: () => select() });
      }}>Approve terminal</Button><Button variant="outline" disabled={writePending || aux.trim().length < 3} onClick={() => {
        mutate.mutate({ path: `${item.path}/${id(selected)}/request-changes`, method: "POST", body: { version: selected.version, note: aux } }, { onSuccess: () => select() });
      }}>Request changes</Button></div></>}
      {selected.status === "approved" && <Button variant={confirm === id(selected) ? "destructive" : "outline"} onClick={() => {
        if (confirm !== id(selected)) { setConfirm(id(selected)); return; }
        mutate.mutate({ path: `/admin/terminals/${selected.terminal_id}`, method: "DELETE" }, { onSuccess: () => select() });
      }}>{confirm === id(selected) ? "Confirm archive" : "Archive terminal"}</Button>}
    </CardContent></Card>}
    <Card><CardContent className="divide-y pt-4">
      {query.isPending && <p className="py-3 text-muted-foreground">Loading…</p>}
      {query.data?.items.length === 0 && <p className="py-3 text-muted-foreground">No records found.</p>}
      {query.data?.items.map((row) => <div key={id(row)} className="flex flex-wrap items-start justify-between gap-3 py-3">
        <div><p className="font-medium">{label(row)}</p>
          <div className="flex flex-wrap gap-x-2 text-sm text-muted-foreground">
            {Object.entries(row).filter(([key, value]) => value !== null && value !== undefined && (["email", "code", "status", "published", "pending", "boarding_locations", "registered_terminals", "pending_terminals", "target_kind", "active", "verified", "roles", "permissions", "kind", "reason", "total_minor", "currency", "valid_until", "updated_at"].includes(key)))
              .map(([key, value]) => <span key={key}>{["active", "verified", "published", "pending", "boarding_locations", "registered_terminals", "pending_terminals"].includes(key) ? `${key.replaceAll("_", " ")}: ` : ""}{Array.isArray(value) ? value.join(", ") : String(value)}</span>)}
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {(["directory", "users", "reports", "terminals", "roles", "templates", "sponsors", "appearance"].includes(section)) &&
            <Button size="sm" variant="outline" disabled={row.built_in === true || (section === "sponsors" || section === "appearance") && row.status !== "draft"}
              onClick={() => select(row)}>{["directory", "reports", "users", "terminals"].includes(section) ? "Manage" : "Edit"}</Button>}
          {(section === "sponsors" || section === "appearance") && row.status === "draft" && <Button size="sm" onClick={() => action(`${item.path}/${id(row)}/publish`, "POST")}>Publish</Button>}
          {section === "appearance" && row.status !== "draft" && <Button size="sm" variant="ghost" onClick={() => action(`${item.path}/${id(row)}/restore`, "POST")}>Restore</Button>}
          {(["roles", "templates", "sponsors", "appearance"].includes(section)) && row.built_in !== true && row.status !== "archived" &&
            <Button size="sm" variant={confirm === id(row) ? "destructive" : "ghost"} onClick={() => {
              if (confirm === id(row)) action(`${item.path}/${id(row)}`, "DELETE"); else setConfirm(id(row));
            }}>{confirm === id(row) ? "Confirm" : ["roles", "templates"].includes(section) ? "Delete" : "Archive"}</Button>}
        </div>
      </div>)}
    </CardContent></Card>
    <div className="flex justify-end gap-2"><Button variant="outline" disabled={cursors.length < 2} onClick={() => setCursors((stack) => stack.slice(0, -1))}>Previous</Button>
      <Button variant="outline" disabled={!query.data?.next_cursor || query.isPlaceholderData} onClick={() => setCursors([...cursors, query.data?.next_cursor ?? null])}>Next</Button></div>
  </section>;
}
