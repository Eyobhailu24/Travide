"use client";

import { Accordion as Primitive } from "radix-ui";
import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";

export const Accordion = Primitive.Root;

export function AccordionItem({ className = "", ...props }: ComponentProps<typeof Primitive.Item>) {
  return <Primitive.Item className={"overflow-hidden rounded-2xl bg-card " + className} {...props} />;
}

export function AccordionTrigger({ children, className = "", ...props }: ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Header><Primitive.Trigger className={"group flex min-h-16 w-full items-center justify-between gap-3 px-5 py-4 text-start text-sm font-semibold " + className} {...props}>{children}<ChevronDown size={16} className="shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" /></Primitive.Trigger></Primitive.Header>;
}

export function AccordionContent({ children, ...props }: ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Content {...props}><div className="grid gap-3 px-5 pb-5">{children}</div></Primitive.Content>;
}
