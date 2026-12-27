"use client";
import { useStrings } from "@/i18n/locale-provider";

import { getPortalContainer } from "@/styles/portal-container";
import { AlertDialog as Primitive } from "radix-ui";
import { Button } from "./ui/button";
export function ConfirmAction({
  open,
  onOpenChange,
  title,
  description,
  pending,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  pending?: boolean;
  error?: string;
  onConfirm: () => void;
}) {
  const { t: tr, locale: uiLocale } = useStrings();

  return (
    <Primitive.Root
      open={open}
      onOpenChange={(value) => {
        if (!pending) onOpenChange(value);
      }}
    >
      <Primitive.Portal container={getPortalContainer()}>
        <Primitive.Overlay className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm" />
        <Primitive.Content className="fixed start-1/2 top-1/2 z-[90] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-3xl bg-background p-7 text-foreground shadow-2xl outline-none">
          <Primitive.Title className="text-xl font-semibold tracking-tight">
            {tr(title)}
          </Primitive.Title>
          <Primitive.Description className="mt-3 text-sm leading-6 text-muted-foreground">
            {tr(description)}
          </Primitive.Description>
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="mt-7 flex justify-end gap-2">
            <Primitive.Cancel asChild>
              <Button variant="ghost" disabled={pending}>
                {tr("Cancel")}
              </Button>
            </Primitive.Cancel>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={onConfirm}
            >
              {pending ? tr("Working…") : tr("Confirm")}
            </Button>
          </div>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
