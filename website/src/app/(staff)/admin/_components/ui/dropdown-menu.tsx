"use client";
import { getPortalContainer } from "@/styles/portal-container";
import { DropdownMenu as Primitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/styles/classes";
export const DropdownMenu = Primitive.Root;
export const DropdownMenuTrigger = Primitive.Trigger;
export function DropdownMenuContent({
  className,
  ...props
}: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal container={getPortalContainer()}>
      <Primitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={7}
        className={cn(
          "z-[80] min-w-44 rounded-2xl bg-background p-1.5 text-foreground shadow-xl outline-none",
          className,
        )}
        {...props}
      />
    </Primitive.Portal>
  );
}
export function DropdownMenuItem({
  className,
  ...props
}: ComponentProps<typeof Primitive.Item>) {
  return (
    <Primitive.Item
      data-slot="dropdown-menu-item"
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm outline-none focus:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
        className,
      )}
      {...props}
    />
  );
}
export function DropdownMenuSeparator() {
  return <Primitive.Separator className="my-1 h-px bg-border/40" />;
}
