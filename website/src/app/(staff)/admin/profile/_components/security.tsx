"use client";
import { useState } from "react";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { ConfirmAction } from "../../_components/confirm-action";
import {
  useProfileWrite,
  useAccountSessions,
  useIdentities,
} from "../_hooks/use-profile";
export function Security() {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [target, setTarget] = useState<string>();
  const write = useProfileWrite();
  const sessions = useAccountSessions();
  const identities = useIdentities();
  return (
    <div className="grid gap-8">
      <form
        className="grid max-w-xl gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (password === repeat)
            write.mutate({
              path: "/password",
              body: { current_password: current, password },
            });
        }}
      >
        <h2 className="font-semibold">Change password</h2>
        <label className="grid gap-2 text-sm">
          Current password
          <Input
            type="password"
            required
            minLength={10}
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm">
          New password
          <Input
            type="password"
            required
            minLength={10}
            maxLength={256}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm">
          Confirm password
          <Input
            type="password"
            required
            autoComplete="new-password"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
          />
        </label>
        {repeat && repeat !== password && (
          <p className="text-xs text-destructive">Passwords do not match.</p>
        )}
        <p className="text-xs text-muted-foreground">
          Changing your password signs out all sessions.
        </p>
        <div>
          <Button disabled={write.isPending || password !== repeat}>
            Change password
          </Button>
        </div>
      </form>
      <section className="space-y-3">
        <h2 className="font-semibold">Active sessions</h2>
        {sessions.isPending && (
          <p className="text-sm text-muted-foreground">Loading sessions…</p>
        )}
        {sessions.data?.items.map((session) => (
          <div
            key={session.id}
            className="flex items-center justify-between gap-4 rounded-2xl bg-card p-4"
          >
            <div>
              <p className="text-sm font-medium">
                {session.current ? "This session" : "Signed-in session"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Started {new Date(session.created_at).toLocaleString()}
              </p>
            </div>
            {!session.current && (
              <Button
                variant="ghost"
                onClick={() => {
                  write.reset();
                  setTarget(session.id);
                }}
              >
                Revoke
              </Button>
            )}
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold">Sign-in methods</h2>
        <p className="text-sm text-muted-foreground">
          Staff sign in with a password and email confirmation.
        </p>
        {identities.data?.items.map((provider) => (
          <p key={provider} className="text-sm capitalize">
            {provider}
          </p>
        ))}
      </section>
      {(write.error || sessions.error || identities.error) && (
        <p role="alert" className="text-sm text-destructive">
          {write.error?.message ||
            sessions.error?.message ||
            identities.error?.message}
        </p>
      )}
      <ConfirmAction
        open={Boolean(target)}
        onOpenChange={(open) => {
          if (!open) setTarget(undefined);
        }}
        title="Revoke this session?"
        description="That device will need to sign in again."
        pending={write.isPending}
        error={write.error?.message}
        onConfirm={() => {
          if (target)
            write.mutate(
              { path: `/sessions/${target}`, method: "DELETE" },
              { onSuccess: () => setTarget(undefined) },
            );
        }}
      />
    </div>
  );
}
