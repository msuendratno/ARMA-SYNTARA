import { useState } from "react";
import { Banner, PageHead, Panel } from "@/components/ui";
import {
  bottleFactor,
  boundaryId,
  calcOee,
  currentAsArchive,
  lineBridge,
  lineIdealCycle,
  lineSnapshot,
  machineOee,
  performanceWarnings,
  rollup,
} from "@/lib/oee/calc";
import { clockFromShift, dur, int, pct } from "@/lib/oee/format";
import { usePlant } from "@/lib/oee/store";
import { cn } from "@/lib/utils";

const PERIODS = [
  { id: "shift", label: "This shift" },
  { id: "hour", label: "By hour" },
  { id: "week", label: "7 days" },
  { id: "month", label: "28 days" },
] as const;

export function OeeView() {
  const plant = usePlant((s) => s.plant);
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["id"]>("shift");
  const line = lineSnapshot(plant);
  const ideal = lineIdealCycle(plant);
  const warnings = performanceWarnings(plant);
  const bridge = lineBridge(plant);
  const current = currentAsArchive(plant);
  const history =
    period === "week"
      ? plant.archives.filter((a) => a.dayAgo <= 6).concat(current)
      : period === "month"
        ? plant.archives.filter((a) => a.dayAgo <= 27).concat(current)
        : [current];
  const rolled = period === "shift" || period === "hour" ? line.oee : rollup(history, ideal);
  const id = boundaryId(plant);
  const factor = id ? bottleFactor(plant, id) : 1;
  const currentHour = Math.min(7, Math.floor(Math.max(0, plant.elapsedSec - 1) / 3600));

  return (
    <div className="space-y-5">
      <PageHead
        kicker="Calculation"
        title="OEE"
        lede="Availability × performance × quality. Line OEE uses finished bottles at the boundary and the line ideal rate. It is not the mean of machine OEE."
      />
      {warnings.map((w) => (
        <Banner key={w.id} tone="warn">
          {w.name} performance is {pct(w.performance)}. LineOS leaves it above 100% so a bad ideal cycle or a double-counting tag stays visible.
        </Banner>
      ))}
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn(
              "h-11 rounded-md border px-4 text-sm",
              period === item.id ? "border-primary bg-primary text-primary-ink" : "border-border bg-surface text-muted",
            )}
            onClick={() => setPeriod(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Big label="OEE" value={pct(rolled.oee)} />
        <Big label="Availability" value={pct(rolled.availability)} />
        <Big label="Performance" value={pct(rolled.performance)} warn={rolled.performanceWarning} />
        <Big label="Quality" value={pct(rolled.quality)} />
      </div>
      <p className="text-sm text-muted">
        {period === "shift" || period === "hour"
          ? `Loading time ${dur(line.oee.plannedSec)} after breaks and communication gaps. Operating ${dur(line.oee.operatingSec)}.`
          : `Weighted from ${history.length} shifts using summed bottles and summed loading time — not an average of the OEE percentages.`}
      </p>

      {period === "hour" && id ? (
        <Panel title="Hourly line result">
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-left text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-2 font-medium">Hour</th>
                  <th className="py-2 font-medium">Good</th>
                  <th className="py-2 font-medium">Total</th>
                  <th className="py-2 font-medium">A</th>
                  <th className="py-2 font-medium">P</th>
                  <th className="py-2 font-medium">Q</th>
                  <th className="py-2 font-medium">OEE</th>
                </tr>
              </thead>
              <tbody>
                {plant.hours.slice(0, currentHour + 1).map((hour) => {
                  const slot = hour.byMachine[id];
                  const result = calcOee({
                    plannedSec: slot?.planned ?? 0,
                    lossSec: Math.max(0, (slot?.planned ?? 0) - (slot?.operating ?? 0)),
                    total: (slot?.total ?? 0) * factor,
                    good: (slot?.good ?? 0) * factor,
                    idealCycleSec: ideal,
                  });
                  return (
                    <tr key={hour.hour} className="border-t border-border">
                      <td className="py-2 font-mono">{clockFromShift(hour.hour * 3600)}</td>
                      <td className="py-2 font-mono tabular-nums">{int((slot?.good ?? 0) * factor)}</td>
                      <td className="py-2 font-mono tabular-nums">{int((slot?.total ?? 0) * factor)}</td>
                      <td className="py-2">{pct(result.availability)}</td>
                      <td className={result.performanceWarning ? "py-2 text-copper" : "py-2"}>{pct(result.performance)}</td>
                      <td className="py-2">{pct(result.quality)}</td>
                      <td className="py-2 font-medium">{pct(result.oee)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      {bridge ? (
        <Panel title="Where this shift went">
          <BridgeBar
            parts={[
              { label: "Breakdown / setup", sec: bridge.availability, tone: "bg-danger" },
              { label: "Starved", sec: bridge.starved, tone: "bg-copper" },
              { label: "Blocked", sec: bridge.blocked, tone: "bg-copper" },
              { label: "Idle", sec: bridge.idle, tone: "bg-faint" },
              { label: "Speed loss", sec: Math.max(0, bridge.speed), tone: "bg-muted" },
              { label: "Rejects", sec: bridge.quality, tone: "bg-danger" },
              { label: "Good production", sec: Math.max(0, bridge.valued), tone: "bg-primary" },
            ]}
          />
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
            <p className="text-muted">Breaks excluded {dur(bridge.breaks)}</p>
            <p className="text-muted">Comms excluded {dur(bridge.comms)}</p>
            <p className="text-muted">
              {bridge.speed < 0 ? `Rate surplus ${dur(Math.abs(bridge.speed))} — faster than the ideal.` : `Speed loss ${dur(bridge.speed)}`}
            </p>
          </div>
        </Panel>
      ) : null}

      <Panel title="Machines beside the line">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 font-medium">Asset</th>
                <th className="py-2 font-medium">Unit</th>
                <th className="py-2 font-medium">A</th>
                <th className="py-2 font-medium">P</th>
                <th className="py-2 font-medium">Q</th>
                <th className="py-2 font-medium">OEE</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-border">
                <td className="py-2 font-medium">Line boundary</td>
                <td className="py-2">bottle</td>
                <td className="py-2">{pct(line.oee.availability)}</td>
                <td className="py-2">{pct(line.oee.performance)}</td>
                <td className="py-2">{pct(line.oee.quality)}</td>
                <td className="py-2 font-medium">{pct(line.oee.oee)}</td>
              </tr>
              {plant.machinesConfig.map((cfg) => {
                const result = machineOee(plant, cfg.id);
                return (
                  <tr key={cfg.id} className="border-t border-border">
                    <td className="py-2">{cfg.name}</td>
                    <td className="py-2">{cfg.unit}</td>
                    <td className="py-2">{pct(result?.availability ?? null)}</td>
                    <td className={result?.performanceWarning ? "py-2 text-copper" : "py-2"}>{pct(result?.performance ?? null)}</td>
                    <td className="py-2">{pct(result?.quality ?? null)}</td>
                    <td className="py-2">{pct(result?.oee ?? null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          Mixer OEE is in batches. A blocked mixer waiting on tank level does not get averaged into the line. Check: A × P × Q equals good bottles × ideal cycle / loading time.
        </p>
      </Panel>
    </div>
  );
}

function Big({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn("mt-1 font-mono text-4xl tabular-nums", warn && "text-copper")}>{value}</p>
    </div>
  );
}

function BridgeBar({ parts }: { parts: { label: string; sec: number; tone: string }[] }) {
  const total = parts.reduce((sum, part) => sum + Math.max(0, part.sec), 0) || 1;
  return (
    <div>
      <div className="flex h-8 overflow-hidden rounded-md">
        {parts.map((part) =>
          part.sec > 0 ? (
            <div key={part.label} className={part.tone} style={{ width: `${(part.sec / total) * 100}%` }} title={part.label} />
          ) : null,
        )}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {parts.map((part) => (
          <li key={part.label}>
            {part.label} {dur(part.sec)}
          </li>
        ))}
      </ul>
    </div>
  );
}
