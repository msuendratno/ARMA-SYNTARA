import * as Dialog from "@radix-ui/react-dialog";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { STATE_LABEL } from "@/lib/oee/catalog";
import type { MachineState } from "@/lib/oee/types";

const buttonStyles = {
  primary: "bg-primary text-primary-ink",
  ghost: "border border-border bg-surface-2 text-fg",
  danger: "bg-danger text-primary-ink",
  copper: "bg-copper text-primary-ink",
} as const;

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonStyles }) {
  return (
    <button
      {...props}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-40",
        buttonStyles[variant],
        className,
      )}
    />
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "h-11 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-fg placeholder:text-faint disabled:opacity-50",
        props.className,
      )}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        "h-11 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-fg disabled:opacity-50",
        props.className,
      )}
    />
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="text-muted">{label}</span>
      {children}
    </label>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-lg border border-border bg-surface p-4", className)}>
      {title || action ? (
        <div className="mb-3 flex items-start justify-between gap-3">
          {title ? <h2 className="text-sm font-semibold text-fg">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function PageHead({
  kicker,
  title,
  lede,
  action,
}: {
  kicker: string;
  title: string;
  lede?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="max-w-3xl">
        <p className="font-mono text-xs text-copper">{kicker}</p>
        <h1 className="mt-1 text-2xl font-semibold text-fg">{title}</h1>
        {lede ? <p className="mt-1 text-sm text-muted">{lede}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Kpi({
  label,
  value,
  hint,
  warn,
}: {
  label: string;
  value: string;
  hint?: string;
  warn?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn("mt-1 font-mono text-3xl font-medium tabular-nums", warn ? "text-copper" : "text-fg")}>
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

const stateTone: Record<MachineState, string> = {
  RUNNING: "bg-primary/15 text-primary",
  IDLE: "bg-surface-3 text-muted",
  STOPPED: "bg-copper/15 text-copper",
  FAULT: "bg-danger/15 text-danger",
  SETUP: "bg-copper/15 text-copper",
  OFFLINE: "bg-surface-3 text-faint",
  STARVED: "bg-copper/15 text-copper",
  BLOCKED: "bg-copper/15 text-copper",
};

export function StatePill({ state, disabled }: { state: MachineState; disabled?: boolean }) {
  const label = disabled ? "Disabled" : (STATE_LABEL[state] ?? state);
  return (
    <span className={cn("inline-flex h-7 items-center gap-2 rounded-full px-2.5 text-xs font-medium", disabled ? "bg-surface-3 text-faint" : stateTone[state])}>
      <span className={cn("size-2 rounded-full", disabled ? "bg-faint" : state === "RUNNING" ? "bg-primary motion-safe:animate-pulse" : "bg-current")} />
      {label}
    </span>
  );
}

export function Banner({ tone, children }: { tone: "warn" | "danger" | "info"; children: ReactNode }) {
  const toneClass = tone === "danger" ? "border-danger/50 text-danger" : tone === "warn" ? "border-copper/50 text-copper" : "border-border text-muted";
  return <div className={cn("rounded-lg border bg-surface px-4 py-3 text-sm", toneClass)}>{children}</div>;
}

export function Modal({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-bg/80" />
        <Dialog.Content className="fixed inset-x-4 top-16 z-50 mx-auto max-w-lg rounded-lg border border-border bg-surface p-5 text-fg md:top-24">
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          <div className="mt-4">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Meter({ value, max, tone = "primary" }: { value: number; max: number; tone?: "primary" | "copper" | "danger" }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const bar = tone === "danger" ? "bg-danger" : tone === "copper" ? "bg-copper" : "bg-primary";
  return (
    <div className="h-2 rounded-full bg-surface-3">
      <div className={cn("h-2 rounded-full", bar)} style={{ width: `${pct}%` }} />
    </div>
  );
}
