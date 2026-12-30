import { useStrings } from "../../../i18n/strings";
import { useRef, useState } from "react";

import { register, type SocialProvider } from "../../../api/account";
import { request } from "../../../api/client";
import {
  exchangeSocial,
  openSocial,
  type SocialHandoff,
} from "../../../api/social";
import { useSession } from "../../../session/session-provider";

type Mode = "login" | "signup" | "reset" | "social";

export function useAccountEntry(locale: "en" | "am" | "om") {
  const { t: tr, locale: uiLocale } = useStrings();

  const { signIn, accept } = useSession();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [proof, setProof] = useState<SocialHandoff>();
  const [resetSent, setResetSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const pending = useRef(false);

  async function action(run: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await run();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Something went wrong.",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function changeMode(next: Mode) {
    setMode(next);
    setError("");
    setMessage("");
    setResetSent(false);
  }
  const identifier = {
    email: email.trim(),
    phone: phone.trim(),
    display_name: name.trim(),
    locale,
  };

  function submit() {
    return action(async () => {
      if (mode === "login")
        return signIn({ email: identifier.email, password });
      if (mode === "signup")
        return accept(await register({ ...identifier, password }));
      if (mode === "social" && proof) {
        const result = await exchangeSocial(proof, identifier);
        if ("access_token" in result) return accept(result);
      }
      if (mode === "reset" && !resetSent) {
        await request("/accounts/password-reset-codes", {
          method: "POST",
          body: { email: identifier.email },
        });
        setResetSent(true);
        setMessage(tr("If an account exists, a code was sent."));
      } else if (mode === "reset") {
        await request("/accounts/password-reset", {
          method: "POST",
          body: { email: identifier.email, code, password },
        });
        changeMode("login");
        setMessage(tr("Password changed. Sign in to continue."));
      }
    });
  }

  function social(provider: SocialProvider) {
    return action(async () => {
      const handoff = await openSocial(provider);
      if (!handoff) return;
      const result = await exchangeSocial(handoff);
      if ("access_token" in result) return accept(result);
      setProof(handoff);
      setEmail(result.email ?? "");
      setName(result.display_name ?? "");
      setMode("social");
    });
  }

  return {
    mode,
    changeMode,
    email,
    setEmail,
    phone,
    setPhone,
    name,
    setName,
    password,
    setPassword,
    code,
    setCode,
    resetSent,
    busy,
    error,
    message,
    submit,
    social,
  };
}
