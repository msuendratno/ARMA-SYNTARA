import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  Cable,
  CalendarClock,
  ClipboardList,
  FileBarChart,
  Gauge,
  LayoutDashboard,
  Lock,
  Settings2,
  ShieldCheck,
  Timer,
  Workflow,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { lineSnapshot } from "@/lib/oee/calc";
import { plantClock, plantDate, pct, shiftLetter } from "@/lib/oee/format";
import { useOperator, usePlant } from "@/lib/oee/store";
import { cn } from "@/lib/utils";
import { Button, TextInput } from "./ui";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/line", label: "Line", icon: Workflow },
  { to: "/oee", label: "OEE", icon: Gauge },
  { to: "/downtime", label: "Downtime", icon: Timer },
  { to: "/alarms", label: "Alarms", icon: Bell },
  { to: "/quality", label: "Quality", icon: ShieldCheck },
  { to: "/orders", label: "Orders", icon: ClipboardList },
  { to: "/shifts", label: "Shifts", icon: CalendarClock },
  { to: "/connectivity", label: "Links", icon: Cable },
  { to: "/reports", label: "Reports", icon: FileBarChart },
  { to: "/config", label: "Configure", icon: Settings2 },
] as const;

function active(path: string, to: string) {
  if (to === "/") return path === "/";
  return path === to || path.startsWith(`${to}/`);
}

export function Shell({ children }: { children: ReactNode }) {
  const plant = usePlant((s) => s.plant);
  const hydrate = usePlant((s) => s.hydrate);
  const tick = usePlant((s) => s.tick);
  const setSession = usePlant((s) => s.setSession);
  const lock = usePlant((s) => s.lock);
  const unlock = usePlant((s) => s.unlock);
  const operator = useOperator();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);

  useEffect(() => {
    hydrate();
    const id = window.setInterval(() => tick(), 1000);
    return () => window.clearInterval(id);
  }, [hydrate, tick]);

  const line = lineSnapshot(plant);
  const alarms = plant.alarms.filter((a) => a.endSec == null && !a.acknowledged).length;
  const primary = NAV.slice(0, 4);
  const moreItems = NAV.slice(4);

  if (plant.locked) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-4 text-fg">
        <form
          className="w-full max-w-sm rounded-lg border border-border bg-surface p-6"
          onSubmit={(e) => {
            e.preventDefault();
            const ok = unlock(pin);
            setPinError(!ok);
            if (ok) setPin("");
          }}
        >
          <BrandLockup />
          <h1 className="mt-1 text-2xl font-semibold">Station locked</h1>
          <p className="mt-2 text-sm text-muted">
            {plant.line.plant}. Enter a station code to resume the shift.
          </p>
          <TextInput
            className="mt-4 font-mono"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Station code"
            aria-label="Station code"
          />
          {pinError ? <p className="mt-2 text-sm text-danger">Code not recognized.</p> : null}
          <Button className="mt-4 w-full" type="submit">
            Unlock
          </Button>
          <p className="mt-4 text-xs text-muted">
            Rina 1111 · Budi 2222 · Agus 3333 · Sari 4444
          </p>
        </form>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-bg text-fg">
      <div className="flex min-h-screen">
        <aside className="no-print sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-surface md:flex">
          <div className="flex items-center gap-3 px-4 py-4">
            <Mark className="size-9 shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold tracking-[0.12em]">ARMA SYNTARA</p>
            </div>
          </div>
          <nav className="flex flex-1 flex-col gap-1 px-2">
            {NAV.map((item) => {
              const Icon = item.icon;
              const on = active(path, item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "flex h-11 items-center gap-3 rounded-md px-3 text-sm",
                    on ? "bg-primary font-medium text-primary-ink" : "text-muted hover:bg-surface-2 hover:text-fg",
                  )}
                >
                  <Icon className="size-4" />
                  {item.label}
                  {item.to === "/alarms" && alarms > 0 ? (
                    <span className={cn("ml-auto font-mono text-xs", on ? "text-primary-ink" : "text-copper")}>{alarms}</span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <p className="px-4 py-4 text-xs text-faint">Read-only to the PLCs. Safety stays in the machine program.</p>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-bg/95 px-3 backdrop-blur sm:gap-3 sm:px-4 md:px-6">
            <div className="flex shrink-0 items-center gap-2 md:hidden">
              <Mark className="size-8" />
              <span className="whitespace-nowrap text-xs font-semibold tracking-[0.1em]">ARMA SYNTARA</span>
            </div>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-medium">{plant.line.lineName}</p>
              <p className="truncate text-xs text-muted">{plant.line.plant}</p>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <div className="hidden text-right sm:block">
                <p className="font-mono text-sm tabular-nums">
                  Shift {shiftLetter(plant.elapsedSec)} · {plantClock(plant.elapsedSec)}
                </p>
                <p className="text-xs text-muted">{plantDate(plant.elapsedSec)} · OEE {pct(line.oee.oee)}</p>
              </div>
              <span className="rounded-full border border-copper/40 px-2 py-1 font-mono text-xs text-copper">SIM</span>
              <Link to="/alarms" className="relative inline-flex size-11 items-center justify-center rounded-md border border-border" aria-label="Alarms">
                <Bell className="size-4" />
                {alarms > 0 ? <span className="absolute right-2 top-2 size-2 rounded-full bg-copper" /> : null}
              </Link>
              <button
                type="button"
                className="inline-flex h-11 max-w-40 items-center rounded-md border border-border px-3 text-left text-sm"
                onClick={() => setMenu((v) => !v)}
              >
                <span className="truncate">
                  <span className="block truncate leading-tight">{operator.name}</span>
                  <span className="block text-xs capitalize text-muted">{operator.role}</span>
                </span>
              </button>
            </div>
          </header>
          {menu ? (
            <div className="no-print border-b border-border bg-surface px-4 py-3 md:px-6">
              <div className="flex flex-wrap gap-2">
                {plant.operators.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    className={cn(
                      "h-11 rounded-md border px-3 text-left text-sm",
                      op.id === operator.id ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface-2",
                    )}
                    onClick={() => {
                      setSession(op.id);
                      setMenu(false);
                    }}
                  >
                    <span className="block font-medium">{op.name}</span>
                    <span className={cn("block text-xs capitalize", op.id === operator.id ? "text-primary-ink" : "text-muted")}>
                      {op.role} · {op.pin}
                    </span>
                  </button>
                ))}
                <Button
                  variant="ghost"
                  onClick={() => {
                    lock();
                    setMenu(false);
                  }}
                >
                  <Lock className="size-4" /> Lock
                </Button>
              </div>
            </div>
          ) : null}
          <main className="flex-1 px-4 pb-24 pt-4 md:px-6 md:pb-8 md:pt-6">{children}</main>
        </div>
      </div>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface md:hidden">
        <div className="grid grid-cols-5">
          {primary.map((item) => {
            const Icon = item.icon;
            const on = active(path, item.to);
            return (
              <Link key={item.to} to={item.to} className={cn("flex h-14 flex-col items-center justify-center gap-1 text-xs", on ? "text-primary" : "text-muted")}>
                <Icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
          <button type="button" className="flex h-14 flex-col items-center justify-center gap-1 text-xs text-muted" onClick={() => setMore((v) => !v)}>
            <Settings2 className="size-4" />
            More
          </button>
        </div>
        {more ? (
          <div className="grid grid-cols-2 gap-2 border-t border-border p-3">
            {moreItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex h-11 items-center rounded-md bg-surface-2 px-3 text-sm"
                onClick={() => setMore(false)}
              >
                {item.label}
              </Link>
            ))}
          </div>
        ) : null}
      </nav>
    </div>
  );
}

function BrandLockup() {
  return (
    <div className="flex items-center gap-3">
      <Mark className="size-9 shrink-0" />
      <div>
        <p className="text-sm font-semibold tracking-[0.12em]">ARMA SYNTARA</p>
      </div>
    </div>
  );
}

function Mark({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M20 4.5 4.5 35h8.2L20 20.6 27.3 35h8.2L20 4.5Z" fill="var(--color-primary)" />
      <path d="M15.5 25h9l-4.5-8.8-4.5 8.8Z" fill="var(--color-surface)" />
      <path d="M8 32.5h24" stroke="var(--color-copper)" strokeWidth="3" strokeLinecap="square" />
    </svg>
  );
}
