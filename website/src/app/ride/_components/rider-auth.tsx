"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { request } from "@/api/client";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";

type Exchange = { verification_required?: true; email?: string; display_name?: string };
type Mode = "login" | "signup" | "reset" | "social";

export function RiderAuth({ handoff, initialLocale }: { handoff?: string; initialLocale: "en" | "am" }) {
  const client = useQueryClient();
  const [mode, setMode] = useState<Mode>("login");
  const [locale, setLocale] = useState(initialLocale);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [resetCode, setResetCode] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const mutation = useMutation({ mutationFn: async (operation: "form" | "handoff" | string) => {
    const post = <T,>(path: string, body: object) => request<T>(`/api/ride${path}`, { method: "POST", body: JSON.stringify(body) });
    if (operation === "handoff" || (operation === "form" && mode === "social")) {
      const verifier = sessionStorage.getItem("travide-social-verifier");
      const proof = handoff || sessionStorage.getItem("travide-social-handoff");
      if (!proof || !verifier) throw new Error("Start social sign-in again from this device.");
      const result = await post<Exchange>("/social/exchange", { handoff: proof, verifier,
        ...(mode === "social" ? { email, phone, display_name: name, locale } : {}) });
      if (result.verification_required) {
        sessionStorage.setItem("travide-social-handoff", proof);
        setEmail(result.email ?? ""); setName(result.display_name ?? ""); setMode("social");
      } else {
        sessionStorage.removeItem("travide-social-verifier"); sessionStorage.removeItem("travide-social-handoff");
        window.history.replaceState(null, "", "/ride");
      }
    } else if (operation === "form" && mode === "reset") {
      if (resetCode) { await post("/accounts/password-reset", { email, password, code }); setMode("login"); setMessage("Password changed."); }
      else { await post("/accounts/password-reset-codes", { email }); setResetCode(true); setMessage("If an account exists, a code was sent."); }
    } else if (operation === "form" && mode === "signup") {
      await post("/accounts", { email, phone, password, display_name: name, locale });
    } else if (operation === "form") {
      await post("/auth/login", { email, password });
    } else {
      const verifier = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
      const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
      sessionStorage.setItem("travide-social-verifier", verifier);
      sessionStorage.setItem("travide-social-locale", locale);
      const { url } = await post<{ url: string }>(`/social/${operation}/start`, { surface: "web", challenge });
      window.location.assign(url);
    }
    await client.invalidateQueries({ queryKey: ["rider-profile"] });
  } });
  const { mutate } = mutation;
  useEffect(() => { if (handoff) { if (sessionStorage.getItem("travide-social-locale") === "am") setLocale("am"); mutate("handoff"); } }, [handoff, mutate]);
  const am = locale === "am";
  const title = (am ? { login: "ግባ", signup: "መለያ ፍጠር", reset: "የይለፍ ቃል ቀይር", social: "ምዝገባውን ጨርስ" }
    : { login: "Sign in", signup: "Create account", reset: "Reset password", social: "Complete signup" })[mode];
  const signup = mode === "signup" || mode === "social";
  return <Card lang={locale} className="page-enter mx-auto w-full max-w-md overflow-hidden border-0 bg-background p-0">
    <img src="/addis-transit.png" alt="" className="h-40 w-full rounded-3xl object-cover" />
    <CardHeader className="px-1"><div className="flex items-center justify-between">
    <CardTitle>{mode === "login" ? (am ? "እንኳን ደህና መጡ።" : "Good to see you.") : title}</CardTitle><Button type="button" variant="ghost" onClick={() => setLocale(am ? "en" : "am")}>{am ? "English" : "አማርኛ"}</Button>
  </div><p className="text-sm text-muted-foreground">{signup ? (am ? "የ7 ቀን ነፃ ሙከራዎን ይጀምሩ።" : "Your seven-day free trial starts at signup.") : (am ? "ወደ ቀጣዩ መድረሻዎ።" : "Find your next connection.")}</p></CardHeader><CardContent className="px-1">
    <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); mutate("form"); }}>
      {signup && <Input aria-label="Name" placeholder={am ? "ስም" : "Name"} value={name} onChange={(event) => setName(event.target.value)} required />}
      <Input type="email" aria-label="Email" placeholder={am ? "ኢሜይል" : "Email"} value={email} onChange={(event) => setEmail(event.target.value)} required />
      {signup && <Input type="tel" aria-label="Phone" placeholder="+251…" value={phone} onChange={(event) => setPhone(event.target.value)} required />}
      {mode === "reset" && resetCode && <Input aria-label="Code" placeholder="Verification code" inputMode="numeric" value={code} onChange={(event) => setCode(event.target.value)} required />}
      {mode !== "social" && (mode !== "reset" || resetCode) && <Input type="password" aria-label="Password" placeholder={am ? "የይለፍ ቃል" : "Password"} value={password} onChange={(event) => setPassword(event.target.value)} required />}
      {mutation.error && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
      <Button disabled={mutation.isPending}>{mode === "reset" && !resetCode ? am ? "ኮድ ላክ" : "Send code" : title}</Button>
    </form>
    {mode === "login" ? <>
      <div className="my-3 flex justify-between"><Button variant="link" onClick={() => setMode("signup")}>{am ? "መለያ ፍጠር" : "Create account"}</Button><Button variant="link" onClick={() => setMode("reset")}>{am ? "የይለፍ ቃል ረሱ?" : "Forgot password?"}</Button></div>
      <div className="flex flex-wrap gap-2">{["google", "facebook", "telegram", "apple"].map((provider) => <Button key={provider} variant="outline"
        className="capitalize" disabled={mutation.isPending} onClick={() => mutate(provider)}>{provider}</Button>)}</div>
    </> : <Button variant="link" onClick={() => { setMode("login"); setResetCode(false); mutation.reset(); }}>{am ? "ወደ መግቢያ ተመለስ" : "Back to sign-in"}</Button>}
  </CardContent></Card>;
}
