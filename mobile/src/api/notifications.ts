import { request } from "./client";
export type AppNotification = {
  id: string;
  title: string;
  title_am: string;
  title_om?: string | null;
  body: string;
  body_am: string;
  body_om?: string | null;
  category: "routes" | "announcements" | "account";
  target_kind: string;
  target_id: string | null;
  destination_url: string | null;
  read_at: string | null;
  created_at: string;
};
export type NotificationPage = {
  items: AppNotification[];
  total: number;
  page: number;
  page_count: number;
  page_size: number;
  unread_count: number;
};
export type NotificationPreferences = {
  routes: boolean;
  announcements: boolean;
  account: boolean;
  email_routes: boolean;
  email_announcements: boolean;
  email_account: boolean;
};
export const notificationPage = (
  token: string,
  page = 1,
  unread = false,
  signal?: AbortSignal,
) =>
  request<NotificationPage>(
    `/notifications?page=${page}&page_size=25&unread=${unread}`,
    { token, signal },
  );
export const notificationDetail = (
  token: string,
  id: string,
  signal?: AbortSignal,
) => request<AppNotification>(`/notifications/${id}`, { token, signal });
export const markNotification = (token: string, id: string, read: boolean) =>
  request<void>(`/notifications/${id}/${read ? "read" : "unread"}`, {
    token,
    method: "POST",
  });
export const readAllNotifications = (token: string) =>
  request<void>("/notifications/read-all", { token, method: "POST" });
export const dismissNotification = (token: string, id: string) =>
  request<void>(`/notifications/${id}`, { token, method: "DELETE" });
