"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { request } from "@/api/client";
import type { Account } from "@/api/contracts";

export function useSignIn() {
  const router = useRouter();
  const [confirmation, setConfirmation] = useState(false);
  const mutation = useMutation({
    mutationFn: (credentials: { email: string; password: string } | { code: string }) => request<(Account & { staff_confirmation_required?: boolean }) | undefined>("/api/session", {
      method: "code" in credentials ? "PATCH" : "POST", body: JSON.stringify(credentials),
    }),
    onSuccess: (account) => {
      if (account?.staff_confirmation_required) { setConfirmation(true); return; }
      router.replace("/admin/submissions"); router.refresh();
    },
  });
  return { ...mutation, confirmation };
}
