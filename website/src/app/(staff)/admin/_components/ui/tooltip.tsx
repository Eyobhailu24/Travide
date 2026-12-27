"use client";
import { getPortalContainer } from "@/styles/portal-container";
import { Tooltip as Primitive } from "radix-ui";
import type { ReactNode } from "react";
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <Primitive.Provider delayDuration={150}>
      <Primitive.Root>
        <Primitive.Trigger asChild>{children}</Primitive.Trigger>
        <Primitive.Portal container={getPortalContainer()}>
          <Primitive.Content
            side="right"
            sideOffset={12}
            className="z-[100] rounded-lg bg-foreground px-3 py-2 text-xs text-background shadow-lg"
          >
            {label}
            <Primitive.Arrow className="fill-foreground" />
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
    </Primitive.Provider>
  );
}
