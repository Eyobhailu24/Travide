"use client";
import * as React from "react";
import { Select as Primitive } from "radix-ui";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/styles/classes";
import { getPortalContainer } from "@/styles/portal-container";
const empty = "__travide_empty__";
type Props = {
  children: React.ReactNode;
  value?: string | number;
  defaultValue?: string | number;
  onValueChange?: (value: string) => void;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  size?: "sm" | "default";
  "aria-label"?: string;
  "aria-invalid"?: boolean;
  placeholder?: string;
};
export function SelectField({
  children,
  value,
  defaultValue,
  onValueChange,
  className,
  size = "default",
  placeholder,
  ...props
}: Props) {
  return (
    <Primitive.Root
      value={value === undefined ? undefined : String(value) || empty}
      defaultValue={
        defaultValue === undefined ? undefined : String(defaultValue) || empty
      }
      onValueChange={(value) => onValueChange?.(value === empty ? "" : value)}
      disabled={props.disabled}
      required={props.required}
      name={props.name}
    >
      <Primitive.Trigger
        id={props.id}
        aria-label={props["aria-label"]}
        aria-invalid={props["aria-invalid"]}
        data-slot="select-trigger"
        className={cn(
          "inline-flex min-w-28 items-center justify-between gap-3 px-3 py-2 text-sm outline-none disabled:cursor-not-allowed disabled:opacity-50",
          size === "sm" && "min-h-9 text-xs",
          className,
        )}
      >
        <Primitive.Value placeholder={placeholder} />
        <Primitive.Icon asChild>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal container={getPortalContainer()}>
        <Primitive.Content
          data-slot="select-content"
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          className="z-[120] max-h-[min(340px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-2xl p-1.5 outline-none"
        >
          <Primitive.ScrollUpButton className="flex justify-center py-1">
            <ChevronUp size={14} />
          </Primitive.ScrollUpButton>
          <Primitive.Viewport>{children}</Primitive.Viewport>
          <Primitive.ScrollDownButton className="flex justify-center py-1">
            <ChevronDown size={14} />
          </Primitive.ScrollDownButton>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
export function SelectOption({
  children,
  value,
  disabled,
  className,
}: {
  children: React.ReactNode;
  value?: string | number;
  disabled?: boolean;
  className?: string;
}) {
  const selectedValue = String(value ?? children);
  return (
    <Primitive.Item
      data-slot="select-item"
      value={selectedValue || empty}
      disabled={disabled}
      className={cn(
        "relative flex min-h-10 cursor-pointer select-none items-center rounded-lg py-2 ps-3 pe-9 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40",
        className,
      )}
    >
      <Primitive.ItemText>{children}</Primitive.ItemText>
      <Primitive.ItemIndicator className="absolute end-3">
        <Check size={15} />
      </Primitive.ItemIndicator>
    </Primitive.Item>
  );
}
