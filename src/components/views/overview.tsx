import { Link } from "@tanstack/react-router";
import { HourChart } from "@/components/hour-chart";
import { LineFlow } from "@/components/flow";
import { Banner, Kpi, Meter, PageHead, Panel, StatePill } from "@/components/ui";
import { bottleFactor, boundaryId, lineSnapshot, machineOee, pareto, performanceWarnings, productOf } from "@/lib/oee/calc";
import { clockFromShift, dur, int, num, pct } from "@/lib/oee/format";
import { usePlant } from "@/lib/oee/store";

export function OverviewView() {
  const plant = usePlant((s) => s.plant);
  const line = lineSnapshot(plant);
  const product = productOf(plant);
  const warnings = performanceWarnings(plant);
  const unassigned = plant.events.filter((e) => e.availabilityLoss && e.category === "Unassigned");
  const active = plant.alarms.filter((a) => a.endSec == null);
  const kw = plant.machines.reduce((sum, m) => sum + (m.telemetry.kw ?? 0), 0);
  const progress = plant.order.targetBottles > 0 ? line.goodBottles / plant.order.targetBottles : 0;
  const id = boundaryId(plant);
  const factor = id ? bottleFactor(plant, id) : 1;
  const currentHour = Math.min(7, Math.floor(Math.max(0, plant.elapsedSec - 1) / 3600));
  const hours = plant.hours.slice(0, currentHour + 1).map((hour) => ({
    label: clockFromShift(hour.hour * 3600),
    bottles: Math.round((id ? hour.byMachine[id]?.good ?? 0 : 0) * factor),
  }));
  const losses = pareto(plant).slice(0, 5);
  const lossMax = losses[0]?.sec ?? 1;

  return (
    <div className="space-y-5">
      <PageHead
        kicker={`${plant.line.lineCode} · ${product.sku}`}
        title="Command"
        lede="Line OEE is finished bottles at the palletizer, not the average of the five machines."
      />

      {warnings.map((w) => (
        <Banner key={w.id} tone="warn">
          {w.name} performance is {pct(w.performance)} and has not been capped. Ideal cycle time looks slower than the real machine — check the tag or the configuration.{" "}
          {w.id === "line" ? (
            <Link to="/oee" className="underline">Review</Link>
          ) : (
            <Link to="/machines/$machineId" params={{ machineId: w.id }} className="underline">Review</Link>
          )}
        </Banner>
      ))}
      {unassigned.length > 0 ? (
        <Banner tone="info">
          {unassigned.length} stop{unassigned.length === 1 ? "" : "s"} still coded Unassigned. Availability will not be honest until a reason is set.{" "}
          <Link to="/downtime" className="text-fg underline">Code downtime</Link>
        </Banner>
      ) : null}
      {plant.order.status !== "running" ? (
        <Banner tone="warn">Order {plant.order.id} is {plant.order.status}. The line is held idle until it is released.</Banner>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-border bg-surface p-4 lg:col-span-1">
          <p className="text-xs text-muted">Line OEE</p>
          <p className="mt-1 font-mono text-5xl font-medium tabular-nums">{pct(line.oee.oee)}</p>
          <p className="mt-2 text-xs text-muted">A {pct(line.oee.availability)} · P {pct(line.oee.performance)} · Q {pct(line.oee.quality)}</p>
          <p className="mt-1 text-xs text-muted">Boundary {line.boundaryName} · {plant.line.referenceUnit}</p>
        </div>
        <Kpi label="Availability" value={pct(line.oee.availability)} hint={`${dur(line.oee.operatingSec)} operating / ${dur(line.oee.plannedSec)} loading`} />
        <Kpi label="Performance" value={pct(line.oee.performance)} hint={`${int(plant.line.idealBottlesPerHour)} btl/h ideal · not capped`} warn={line.oee.performanceWarning} />
        <Kpi label="Quality" value={pct(line.oee.quality)} hint={`Line yield ${pct(line.lineYield)} from filler infeed`} />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs text-muted">Good bottles this shift</p>
          <p className="mt-1 font-mono text-3xl tabular-nums">{int(line.goodBottles)}</p>
          <p className="mt-2 text-xs text-muted">of {int(plant.order.targetBottles)} on {plant.order.id}</p>
          <div className="mt-3"><Meter value={line.goodBottles} max={plant.order.targetBottles} /></div>
          <p className="mt-2 text-xs text-muted">{pct(progress)} of the order · {product.name}</p>
        </div>
        <Kpi label="Pallets closed" value={int(plant.machines.find((m) => m.id === "pl")?.pallets ?? 0)} hint={`${product.cartonsPerPallet} cartons · ${product.bottlesPerCarton} bottles each`} />
        <Kpi label="Line power" value={`${num(kw, 1)} kW`} hint="Sum of machine loads, not a billing meter" />
      </div>

      <Panel title="Bottling line" action={<span className="text-xs text-muted">Tap a machine</span>}>
        <LineFlow />
        <p className="mt-3 text-sm text-muted">{line.constraint}</p>
      </Panel>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {plant.machinesConfig.map((cfg) => {
          const live = plant.machines.find((m) => m.id === cfg.id);
          const oee = machineOee(plant, cfg.id);
          if (!live) return null;
          return (
            <Link key={cfg.id} to="/machines/$machineId" params={{ machineId: cfg.id }} className="rounded-lg border border-border bg-surface p-4 hover:border-primary">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{cfg.name}</h2>
                <StatePill state={live.state} disabled={!cfg.enabled} />
              </div>
              <p className="mt-3 font-mono text-3xl tabular-nums">{pct(oee?.oee ?? null)}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-muted">
                <span>A {pct(oee?.availability ?? null)}</span>
                <span className={oee?.performanceWarning ? "text-copper" : ""}>P {pct(oee?.performance ?? null)}</span>
                <span>Q {pct(oee?.quality ?? null)}</span>
              </div>
              <p className="mt-2 font-mono text-sm tabular-nums text-fg">
                {int(live.good)} {cfg.unit} good · {num(live.speedPerMin, live.speedPerMin >= 20 ? 0 : 2)} /min
              </p>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-5">
        <Panel title="Good bottles by hour" className="lg:col-span-3">
          <HourChart data={hours} />
        </Panel>
        <Panel title="Availability losses" className="lg:col-span-2">
          <ul className="space-y-3">
            {losses.map((loss) => (
              <li key={loss.category}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <span>{loss.category}</span>
                  <span className="font-mono tabular-nums text-muted">{dur(loss.sec)}</span>
                </div>
                <Meter value={loss.sec} max={lossMax} tone={loss.category === "Unassigned" ? "copper" : "danger"} />
              </li>
            ))}
          </ul>
          {active.length > 0 ? (
            <div className="mt-4 border-t border-border pt-3">
              <p className="text-xs text-muted">Active alarms</p>
              <ul className="mt-2 space-y-2">
                {active.slice(0, 3).map((alarm) => (
                  <li key={alarm.id} className="text-sm">
                    <span className="font-mono text-copper">{alarm.code}</span> {alarm.message}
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
