export type Column = { key: string; label: string; sort?: string };
export const columns: Record<string, Column[]> = {
  users: [
    { key: "display_name", label: "Name", sort: "display_name" },
    { key: "email", label: "Email", sort: "email" },
    { key: "roles", label: "Roles" },
    { key: "active", label: "Status", sort: "active" },
  ],
  roles: [
    { key: "label", label: "Role", sort: "label" },
    { key: "code", label: "Code", sort: "code" },
    { key: "permissions", label: "Permissions" },
  ],
  templates: [
    { key: "label", label: "Template", sort: "label" },
    { key: "permissions", label: "Permissions" },
    { key: "updated_at", label: "Updated", sort: "updated_at" },
  ],
  directory: [
    { key: "name", label: "Boarding point", sort: "name" },
    { key: "kind", label: "Type", sort: "kind" },
    { key: "landmark", label: "Landmark" },
  ],
  reports: [
    { key: "reason", label: "Report", sort: "reason" },
    { key: "target_kind", label: "About", sort: "target_kind" },
    { key: "status", label: "Status", sort: "status" },
    { key: "updated_at", label: "Updated", sort: "updated_at" },
  ],
  sponsors: [
    { key: "title", label: "Sponsor", sort: "title" },
    { key: "status", label: "Status", sort: "status" },
    { key: "starts_at", label: "Starts" },
    { key: "updated_at", label: "Updated", sort: "updated_at" },
  ],
  appearance: [
    { key: "label", label: "Preset", sort: "label" },
    { key: "effect", label: "Effect" },
    { key: "status", label: "Status", sort: "status" },
    { key: "updated_at", label: "Updated", sort: "updated_at" },
  ],
  billing: [
    { key: "account_name", label: "Passenger" },
    { key: "provider", label: "Provider", sort: "provider" },
    { key: "status", label: "Status", sort: "status" },
    { key: "amount_minor", label: "Amount", sort: "amount_minor" },
    { key: "valid_until", label: "Valid until", sort: "valid_until" },
  ],
  audit: [
    { key: "action", label: "Action", sort: "action" },
    { key: "actor_id", label: "Account" },
    { key: "target_id", label: "Record" },
    { key: "created_at", label: "Time", sort: "created_at" },
  ],
  terminals: [
    { key: "name", label: "Terminal", sort: "name" },
    { key: "subcity", label: "Subcity", sort: "subcity" },
    { key: "status", label: "Status", sort: "status" },
    { key: "updated_at", label: "Updated", sort: "updated_at" },
  ],
};
export const defaultSort: Record<string, string> = {
  users: "display_name",
  roles: "label",
  templates: "label",
  directory: "name",
  audit: "-created_at",
};
export const statuses: Record<string, string[]> = {
  users: ["active", "suspended"],
  reports: ["open", "recheck", "resolved"],
  terminals: ["pending", "approved", "changes_requested"],
  sponsors: ["draft", "published", "archived"],
  appearance: ["draft", "published", "archived"],
  billing: ["active", "pending", "expired"],
};
