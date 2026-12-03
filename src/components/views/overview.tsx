import { Link } from "@tanstack/react-router";
import { HourChart } from "@/components/hour-chart";
import { OeeTrendChart, ProductionStatusChart, type StatusDatum, type TrendPoint } from "@/components/overview-charts";
import { Banner, Meter, PageHead, Panel } from "@/components/ui";
import { bottleFactor, boundaryId, calcOee, lineIdealCycle, lineSnapshot, pareto, performanceWarnings, productOf } from "@/lib/oee/calc";
import { clockFromShift, dur, int, pct } from "@/lib/oee/format";
import { usePlant } from "@/lib/oee/store";

const STATUS_COLORS = {
  running: "var(--color-primary)",
  stopped: "var(--color-copper)",
  waiting: "var(--color-border)",
};

export function OverviewView() {
  const plant = usePlant((s) => s.plant);
  const line = lineSnapshot(plant);
  const product = productOf(plant);
  const warnings = performanceWarnings(plant);
  const unassigned = plant.events.filter((event) => event.availabilityLoss && event.category === "Unassigned");
  const active = plant.alarms.filter((alarm) => alarm.endSec == null);
  const id = boundaryId(plant);
  const factor = id ? bottleFactor(plant, id) : 1;
  const currentHour = Math.min(7, Math.floor(Math.max(0, plant.elapsedSec - 1) / 3600));
  const hours = plant.hours.slice(0, currentHour + 1).map((hour) => ({
    label: clockFromShift(hour.hour * 3600),
    bottles: Math.round((id ? hour.byMachine[id]?.good ?? 0 : 0) * factor),
  }));
  const trend: TrendPoint[] = plant.hours.slice(0, currentHour + 1).map((hour) => {
    const slot = id ? hour.byMachine[id] : undefined;
    const result = slot
      ? calcOee({
          plannedSec: slot.planned,
          lossSec: Math.max(0, slot.planned - slot.operating),
          total: slot.total * factor,
          good: slot.good * factor,
          idealCycleSec: lineIdealCycle(plant),
        })
      : null;
    return {
      label: clockFromShift(hour.hour * 3600),
      oee: result?.oee == null ? null : result.oee * 100,
    };
  });
  const states = plant.machinesConfig
    .filter((config) => config.enabled)
    .flatMap((config) => {
      const machine = plant.machines.find((item) => item.id === config.id);
      return machine ? [machine.state] : [];
    });
  const status: StatusDatum[] = [
    { name: "Running", value: states.filter((state) => state === "RUNNING").length, color: STATUS_COLORS.running },
    { name: "Stopped / fault", value: states.filter((state) => state === "STOPPED" || state === "FAULT").length, color: STATUS_COLORS.stopped },
    {
      name: "Waiting",
      value: states.filter((state) => state !== "RUNNING" && state !== "STOPPED" && state !== "FAULT").length,
      color: STATUS_COLORS.waiting,
    },
  ];
  const losses = pareto(plant).slice(0, 5);
  const lossMax = losses[0]?.sec ?? 1;
  const kw = plant.machines.reduce((sum, machine) => sum + (machine.telemetry.kw ?? 0), 0);

  return (
    <div className="space-y-5">
      <PageHead
        kicker={`${plant.line.lineCode} · ${product.sku}`}
        title="Overview"
        lede="Live line performance and production status for this shift."
        action={
          <div className="text-right text-sm">
            <p className="font-medium tabular-nums">{int(line.goodBottles)} / {int(plant.order.targetBottles)} bottles</p>
            <p className="text-xs text-muted">Order {plant.order.id} · {plant.order.status}</p>
          </div>
        }
      />

      {warnings.map((warning) => (
        <Banner key={warning.id} tone="warn">
          {warning.name} performance is {pct(warning.performance)} and has not been capped. Review the ideal cycle time or machine configuration.{" "}
          {warning.id === "line" ? (
            <Link to="/oee" className="underline">Review OEE</Link>
          ) : (
            <Link to="/machines/$machineId" params={{ machineId: warning.id }} className="underline">Review machine</Link>
          )}
        </Banner>
      ))}
      {unassigned.length > 0 ? (
        <Banner tone="info">
          {unassigned.length} stop{unassigned.length === 1 ? "" : "s"} still coded Unassigned. Classify downtime to keep availability accurate.{" "}
          <Link to="/downtime" className="text-fg underline">Review downtime</Link>
        </Banner>
      ) : null}
      {plant.order.status !== "running" ? (
        <Banner tone="warn">Order {plant.order.id} is {plant.order.status}. Production is held until the order is released.</Banner>
      ) : null}

      <section aria-label="Line OEE indicators" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiDonut label="OEE" value={line.oee.oee} detail={`${line.boundaryName} boundary`} />
        <KpiDonut
          label="Availability"
          value={line.oee.availability}
          detail={`${dur(line.oee.operatingSec)} operating`}
        />
        <KpiDonut
          label="Performance"
          value={line.oee.performance}
          detail={`${int(plant.line.idealBottlesPerHour)} bottles/h ideal`}
          warn={line.oee.performanceWarning}
        />
        <KpiDonut label="Quality" value={line.oee.quality} detail={`Yield ${pct(line.lineYield)} from filler`} />
      </section>

      <div className="grid gap-3 xl:grid-cols-3">
        <Panel title="OEE Trend" action={<span className="text-xs text-muted">This shift · hourly</span>} className="xl:col-span-2">
          <OeeTrendChart data={trend} />
        </Panel>
        <Panel title="Production Status" action={<span className="text-xs text-muted">Enabled machines</span>}>
          <ProductionStatusChart data={status} total={states.length} />
        </Panel>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Panel
          title="Production Output"
          action={<span className="text-xs text-muted">Good bottles per hour · {dur(line.oee.plannedSec)} planned</span>}
        >
          <HourChart data={hours} />
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
            <span>{product.name} · {plant.order.id}</span>
            <span>{int(kw)} kW line load</span>
          </div>
        </Panel>
        <Panel title="Top Downtime Causes" action={<span className="text-xs text-muted">Availability loss</span>}>
          {losses.length > 0 ? (
            <ul className="space-y-4">
              {losses.map((loss) => (
                <li key={loss.category}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                    <span className="truncate">{loss.category}</span>
                    <span className="shrink-0 font-mono tabular-nums text-muted">{dur(loss.sec)}</span>
                  </div>
                  <Meter value={loss.sec} max={lossMax} tone={loss.category === "Unassigned" ? "copper" : "primary"} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-12 text-center text-sm text-muted">No availability losses recorded this shift.</p>
          )}
          {active.length > 0 ? (
            <div className="mt-4 border-t border-border pt-3">
              <p className="text-xs font-medium text-muted">Active alarms · {active.length}</p>
              <ul className="mt-2 space-y-2">
                {active.slice(0, 3).map((alarm) => (
                  <li key={alarm.id} className="text-sm">
                    <Link to="/alarms" className="font-mono text-copper underline">{alarm.code}</Link> {alarm.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}

function KpiDonut({ label, value, detail, warn = false }: { label: string; value: number | null; detail: string; warn?: boolean }) {
  const radius = 39;
  const circumference = 2 * Math.PI * radius;
  const progress = value == null ? 0 : Math.max(0, Math.min(1, value));
  const stroke = warn ? "var(--color-copper)" : "var(--color-primary)";

  return (
    <article className="flex min-w-0 flex-col items-start gap-3 rounded-lg border border-border bg-surface p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-4">
      <div className="relative size-[4.5rem] shrink-0 sm:size-20">
        <svg className="size-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--color-surface-3)" strokeWidth="8" />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke={stroke}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${circumference * progress} ${circumference}`}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-mono text-sm font-medium tabular-nums sm:text-base" aria-label={`${label} ${pct(value)}`}>
          {pct(value, 0)}
        </span>
      </div>
      <div className="min-w-0">
        <h2 className="text-sm font-medium text-muted">{label}</h2>
        <p className="mt-1 truncate text-xs text-faint">{detail}</p>
      </div>
    </article>
  );
}
