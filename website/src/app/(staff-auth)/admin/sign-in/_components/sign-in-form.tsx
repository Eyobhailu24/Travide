"use client";
import { useStrings } from "@/i18n/locale-provider";

import { useSignIn } from "../_hooks/use-sign-in";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function SignInForm() {
  const { t: tr, locale: uiLocale } = useStrings();

  const signIn = useSignIn();
  return (
    <Card className="w-full max-w-md rounded-[1.75rem] border-0 bg-background p-2 shadow-none">
      <CardHeader className="gap-2">
        <span className="mb-5 text-2xl font-bold tracking-[-.07em]">
          {tr("travide")}
          <span className="text-[var(--location)]">.</span>
        </span>
        <CardTitle className="text-3xl tracking-[-.04em]">
          {tr("Welcome to your workspace.")}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {tr("Sign in to manage a better way around Addis.")}
        </p>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            signIn.mutate(
              signIn.confirmation
                ? { code: String(form.get("code")) }
                : {
                    email: String(form.get("email")),
                    password: String(form.get("password")),
                  },
            );
          }}
        >
          {signIn.confirmation ? (
            <div className="grid gap-2">
              <Label htmlFor="code">{tr("Staff verification code")}</Label>
              <Input
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
              />
            </div>
          ) : (
            <>
              <div className="grid gap-2">
                <Label htmlFor="email">{tr("Email")}</Label>
                <Input
                  className="h-12 rounded-xl bg-card"
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  maxLength={254}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="password">{tr("Password")}</Label>
                <Input
                  className="h-12 rounded-xl bg-card"
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  maxLength={256}
                  required
                />
              </div>
            </>
          )}
          {signIn.isError && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{signIn.error.message}</AlertDescription>
            </Alert>
          )}
          <Button
            disabled={signIn.isPending}
            className="mt-1 h-12 rounded-xl"
            type="submit"
          >
            {signIn.isPending
              ? tr("Please wait…")
              : signIn.confirmation
                ? tr("Verify")
                : tr("Sign in")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
