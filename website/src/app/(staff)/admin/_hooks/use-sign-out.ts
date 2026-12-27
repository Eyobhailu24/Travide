"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { request } from "@/api/client";

export function useSignOut() {
  const router = useRouter();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => request<void>("/api/session", { method: "DELETE" }),
    onSuccess: () => { client.clear(); router.replace("/admin/sign-in"); router.refresh(); },
  });
}
