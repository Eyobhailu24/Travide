"use client";

import { useSignIn } from "../_hooks/use-sign-in";
import { Alert, AlertDescription } from "./ui/alert";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function SignInForm() {
  const signIn = useSignIn();
  return (
    <Card className="w-full max-w-sm rounded-2xl border-border bg-white shadow-none">
      <CardHeader className="gap-2">
        <span className="text-sm font-semibold text-primary">Travide</span>
        <CardTitle className="text-2xl tracking-tight">Staff sign-in</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          signIn.mutate(signIn.confirmation ? { code: String(form.get("code")) } :
            { email: String(form.get("email")), password: String(form.get("password")) });
        }}>
          {signIn.confirmation ? <div className="grid gap-2"><Label htmlFor="code">Staff verification code</Label>
            <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
          </div> : <>
          <div className="grid gap-2"><Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="username" maxLength={254} required />
          </div>
          <div className="grid gap-2"><Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" maxLength={256} required />
          </div>
          </>}
          {signIn.isError && <Alert variant="destructive" role="alert"><AlertDescription>{signIn.error.message}</AlertDescription></Alert>}
          <Button disabled={signIn.isPending} className="mt-1 h-10" type="submit">
            {signIn.isPending ? "Please wait…" : signIn.confirmation ? "Verify" : "Sign in"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
