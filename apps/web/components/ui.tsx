"use client";

import { Dialog as D, DropdownMenu as DM, Popover as P, Tooltip as T } from "radix-ui";
import { X } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "ghost" | "outline" | "danger" | "subtle";
const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-fg hover:opacity-90 shadow-sm shadow-accent/20",
  ghost: "text-muted hover:text-fg hover:bg-elevated",
  outline: "border border-line bg-panel text-fg hover:bg-elevated",
  danger: "text-red-500 hover:bg-red-500/10",
  subtle: "bg-elevated text-fg hover:bg-line/60",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "icon" }>(
  function Button({ className, variant = "outline", size = "md", ...props }, ref) {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 cursor-pointer",
          size === "sm" && "h-7 px-2.5 text-xs",
          size === "md" && "h-9 px-3.5",
          size === "icon" && "h-8 w-8",
          variants[variant],
          className,
        )}
        {...props}
      />
    );
  },
);

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-9 w-full rounded-lg border border-line bg-panel px-3 text-sm text-fg placeholder:text-subtle outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/15",
        className,
      )}
      {...props}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-fg placeholder:text-subtle outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/15",
        className,
      )}
      {...props}
    />
  );
});

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-elevated px-1 font-mono text-[10px] text-muted", className)}>
      {children}
    </kbd>
  );
}

export function Tag({ name, className, onRemove }: { name: string; className?: string; onRemove?: () => void }) {
  const [parent, ...rest] = name.split("/");
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md bg-elevated px-1.5 py-0.5 text-xs text-muted ring-1 ring-line/60", className)}>
      <span className="text-subtle">#</span>
      {rest.length ? (
        <>
          <span className="text-subtle">{parent}/</span>
          <span className="text-fg/80">{rest.join("/")}</span>
        </>
      ) : (
        <span className="text-fg/80">{parent}</span>
      )}
      {onRemove && (
        <button onClick={onRemove} className="ml-0.5 rounded text-subtle hover:text-fg cursor-pointer" aria-label={`Quitar ${name}`}>
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}

export function CollectionDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block h-2 w-2 shrink-0 rounded-full", className)} style={{ background: color }} />;
}

// ---------- Dialog ----------

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] data-[state=open]:animate-in" />
        <D.Content
          className={cn(
            "fixed left-1/2 top-[15vh] z-50 w-[min(92vw,480px)] -translate-x-1/2 rounded-2xl border border-line bg-panel p-5 shadow-2xl shadow-black/30 outline-none data-[state=open]:animate-in",
            className,
          )}
          aria-describedby={description ? undefined : undefined}
        >
          {title ? <D.Title className="text-base font-semibold">{title}</D.Title> : <D.Title className="sr-only">Diálogo</D.Title>}
          {description ? <D.Description className="mt-1 text-sm text-muted">{description}</D.Description> : <D.Description className="sr-only">-</D.Description>}
          <div className={title ? "mt-4" : ""}>{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export const DialogRaw = D;

// ---------- Dropdown ----------

export const Menu = DM.Root;
export const MenuTrigger = DM.Trigger;
export function MenuContent({ children, align = "end", className }: { children: ReactNode; align?: "start" | "end" | "center"; className?: string }) {
  return (
    <DM.Portal>
      <DM.Content
        align={align}
        sideOffset={6}
        className={cn("z-50 min-w-48 rounded-xl border border-line bg-panel p-1 shadow-xl shadow-black/20 data-[state=open]:animate-in", className)}
      >
        {children}
      </DM.Content>
    </DM.Portal>
  );
}
export function MenuItem({ children, onSelect, danger, className }: { children: ReactNode; onSelect?: () => void; danger?: boolean; className?: string }) {
  return (
    <DM.Item
      onSelect={onSelect}
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm outline-none data-[highlighted]:bg-elevated",
        danger ? "text-red-500" : "text-fg",
        className,
      )}
    >
      {children}
    </DM.Item>
  );
}
export const MenuSeparator = () => <DM.Separator className="my-1 h-px bg-line" />;
export const MenuLabel = ({ children }: { children: ReactNode }) => <DM.Label className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-subtle">{children}</DM.Label>;

// ---------- Popover ----------

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export const PopoverAnchor = P.Anchor;
export function PopoverContent({ children, className, align = "start" }: { children: ReactNode; className?: string; align?: "start" | "end" | "center" }) {
  return (
    <P.Portal>
      <P.Content
        align={align}
        sideOffset={6}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={cn("z-50 rounded-xl border border-line bg-panel p-1 shadow-xl shadow-black/20 data-[state=open]:animate-in", className)}
      >
        {children}
      </P.Content>
    </P.Portal>
  );
}

// ---------- Tooltip ----------

export function Tip({ label, children, side = "top" }: { label: ReactNode; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <T.Provider delayDuration={300}>
      <T.Root>
        <T.Trigger asChild>{children}</T.Trigger>
        <T.Portal>
          <T.Content side={side} sideOffset={6} className="z-50 rounded-md bg-fg px-2 py-1 text-xs text-bg shadow-lg data-[state=delayed-open]:animate-in">
            {label}
          </T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  );
}
