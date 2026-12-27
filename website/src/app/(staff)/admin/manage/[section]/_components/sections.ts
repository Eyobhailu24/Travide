export const sections = {
  coverage: { title: "Citywide coverage", path: "/admin/coverage" },
  terminals: {
    title: "Terminal submissions",
    path: "/admin/terminal-revisions",
  },
  users: { title: "Users", path: "/admin/users" },
  roles: { title: "Roles", path: "/admin/roles" },
  templates: { title: "Role templates", path: "/admin/role-templates" },
  directory: { title: "Boarding directory", path: "/admin/boarding-locations" },
  reports: { title: "Reports", path: "/admin/reports" },
  sponsors: { title: "Sponsor ads", path: "/admin/sponsor-ads" },
  appearance: { title: "Appearance", path: "/admin/appearance" },
  billing: { title: "Subscriptions", path: "/billing/admin/subscriptions" },
  audit: { title: "Audit log", path: "/admin/audit-events" },
} as const;
export type Section = keyof typeof sections;

type Field = { key: string; title: string; type?: string; optional?: boolean };
const schedule: Field[] = [
  { key: "starts_at", title: "Starts", type: "datetime-local", optional: true },
  { key: "ends_at", title: "Ends", type: "datetime-local", optional: true },
];
export const fields: Partial<Record<Section, Field[]>> = {
  roles: [
    { key: "code", title: "Role code" },
    { key: "label", title: "Name" },
    { key: "permissions", title: "Permissions", type: "permissions" },
  ],
  templates: [
    { key: "label", title: "Name" },
    { key: "permissions", title: "Permissions", type: "permissions" },
  ],
  sponsors: [
    { key: "title", title: "English sponsor title" },
    { key: "title_am", title: "Amharic sponsor title" },
    { key: "title_om", title: "Afaan Oromoo sponsor title" },
    {
      key: "destination_url",
      title: "Sponsor link",
      type: "url",
      optional: true,
    },
    { key: "photo_id", title: "Image", type: "upload", optional: true },
    ...schedule,
  ],
  appearance: [
    { key: "label", title: "Preset name" },
    { key: "light_primary", title: "Light accent", type: "color" },
    { key: "dark_primary", title: "Dark accent", type: "color" },
    { key: "effect", title: "Seasonal effect", type: "effect" },
    ...schedule,
  ],
  billing: [
    { key: "default_minor", title: "Monthly price (ETB)", type: "money" },
    { key: "android_product", title: "Google Play product ID", optional: true },
    {
      key: "android_offer",
      title: "Google Play base plan or offer ID",
      optional: true,
    },
    {
      key: "android_price_label",
      title: "Approved Google Play price",
      optional: true,
    },
    { key: "ios_product", title: "App Store product ID", optional: true },
    {
      key: "ios_price_label",
      title: "Approved App Store price",
      optional: true,
    },
  ],
};

export const sectionPermissions: Record<Section, string> = {
  coverage: "routes.review",
  terminals: "routes.review",
  directory: "routes.review",
  users: "access.manage",
  roles: "access.manage",
  templates: "access.manage",
  reports: "reviews.manage",
  sponsors: "ads.manage",
  appearance: "appearance.publish",
  billing: "billing.manage",
  audit: "access.manage",
};
