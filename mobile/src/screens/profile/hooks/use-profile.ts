import { useCallback, useEffect, useRef, useState } from "react";

import {
  readProfile,
  type Profile,
  type SocialProvider,
} from "../../../api/account";
import { request } from "../../../api/client";
import { exchangeSocial, openSocial } from "../../../api/social";
import { useSession } from "../../../session/session-provider";

export function useProfile() {
  const { session, refresh, signOut, accept } = useSession();
  const token = session?.token ?? "";
  const [profile, setProfile] = useState<Profile>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const actionPending = useRef(false);
  const load = useCallback(
    () =>
      readProfile(token)
        .then(setProfile)
        .catch((failure) => setError(failure.message)),
    [token],
  );
  useEffect(() => {
    void load();
  }, [load]);
  async function action(run: () => Promise<void | boolean>, done: string) {
    if (actionPending.current) return false;
    actionPending.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if ((await run()) === false) return false;
      setMessage(done);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try again.");
      return false;
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  }
  const accountPath = "/accounts/me";
  const send = (channel: "email" | "phone", value: string) =>
    action(async () => {
      await request(`${accountPath}/contact-codes`, {
        token,
        method: "POST",
        body: { channel, [channel]: value.trim() },
      });
    }, "Verification code sent.");
  const verify = (channel: "email" | "phone", code: string) =>
    action(async () => {
      setProfile(
        await request<Profile>(`${accountPath}/verify-contact`, {
          token,
          method: "POST",
          body: { channel, code },
        }),
      );
      await refresh();
    }, "Contact verified.");
  const save = (display_name: string, locale: "en" | "am" | "om") =>
    action(async () => {
      setProfile(
        await request<Profile>(accountPath, {
          token,
          method: "PATCH",
          body: { display_name, locale },
        }),
      );
      await refresh();
    }, "Profile updated.");
  const password = (current_password: string, password: string) =>
    action(async () => {
      await request(`${accountPath}/password`, {
        token,
        method: "POST",
        body: { current_password, password },
      });
      await signOut();
    }, "Password changed.");
  const remove = () =>
    action(async () => {
      await request(accountPath, { token, method: "DELETE" });
      await signOut();
    }, "Account deleted.");
  const link = (provider: SocialProvider) =>
    action(async () => {
      const flow = await openSocial(provider, token);
      if (!flow) return false;
      const result = await exchangeSocial(flow);
      if (!("access_token" in result))
        throw new Error(
          "Complete contact verification before linking this sign-in method.",
        );
      await accept(result);
    }, "Sign-in method linked.");
  return {
    profile,
    busy,
    error,
    message,
    send,
    verify,
    save,
    password,
    remove,
    link,
    signOut,
    load,
  };
}
