import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button, Field, PageHead, Panel, Select, StatePill, TextInput } from "@/components/ui";
import { machineBridge, machineOee, productOf } from "@/lib/oee/calc";
import { PHYS, PROTOCOL_LABEL } from "@/lib/oee/catalog";
import { dur, int, num, pct, plantClock } from "@/lib/oee/format";
import { canSupervise, useOperator, usePlant } from "@/lib/oee/store";
import { readTag } from "@/lib/oee/tags";
import type { MachineKind } from "@/lib/oee/types";

export function MachineView({ machineId }: { machineId: string }) {
  const plant = usePlant((s) => s.plant);
  const declareStop = usePlant((s) => s.declareStop);
  const releaseStop = usePlant((s) => s.releaseStop);
  const operator = useOperator();
  const cfg = plant.machinesConfig.find((m) => m.id === machineId);
  const live = plant.machines.find((m) => m.id === machineId);
  const [category, setCategory] = useState("Operator Delay");
  const [reason, setReason] = useState("");

  if (!cfg || !live) {
    return (
      <div>
        <PageHead kicker="Machine" title="Not on this line" />
        <Link to="/line" className="text-sm text-primary underline">Back to the line</Link>
      </div>
    );
  }

  const oee = machineOee(plant, cfg.id);
  const bridge = machineBridge(plant, cfg.id);
  const product = productOf(plant);
  const tags = plant.tags.filter((t) => t.machineId === cfg.id);
  const events = plant.events.filter((e) => e.machineId === cfg.id).slice().reverse().slice(0, 8);
  const allowed = canSupervise(operator.role) || operator.role === "operator";

  return (
    <div className="space-y-5">
      <PageHead
        kicker={`${cfg.plcBrand} ${cfg.plcModel} · ${PROTOCOL_LABEL[cfg.protocol]}`}
        title={cfg.name}
        lede={about(cfg.kind, product.bottlesPerBatch, product.bottlesPerCarton, product.cartonsPerPallet)}
        action={<StatePill state={live.state} disabled={!cfg.enabled} />}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Machine OEE" value={pct(oee?.oee ?? null)} hint={`In ${live.state.toLowerCase()} for ${dur(plant.elapsedSec - live.stateSince)}`} />
        <Stat label="Availability" value={pct(oee?.availability ?? null)} hint={dur(oee?.operatingSec ?? 0) + " operating"} />
        <Stat label="Performance" value={pct(oee?.performance ?? null)} hint={oee?.performanceWarning ? "Above 100% — ideal cycle is suspect" : `Ideal ${num(cfg.idealCycleSec, cfg.idealCycleSec < 2 ? 2 : 0)} s`} warn={oee?.performanceWarning} />
        <Stat label="Quality" value={pct(oee?.quality ?? null)} hint={`${int(live.reject)} ${cfg.unit} rejected`} />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="This machine">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {kpis(cfg.kind, live, cfg.idealCycleSec, product.bottlesPerCarton).map((row) => (
              <div key={row.label}>
                <dt className="text-muted">{row.label}</dt>
                <dd className="font-mono text-lg tabular-nums">{row.value}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel title="Shift bridge">
          {bridge ? (
            <ul className="space-y-2 text-sm">
              <Row label="Loading time" value={dur(bridge.planned)} />
              <Row label="Availability loss" value={dur(bridge.availability)} />
              <Row label="Starved" value={dur(bridge.starved)} />
              <Row label="Blocked" value={dur(bridge.blocked)} />
              <Row label="Idle" value={dur(bridge.idle)} />
              <Row label={bridge.speed < 0 ? "Faster than ideal" : "Speed loss"} value={dur(Math.abs(bridge.speed))} />
              <Row label="Breaks excluded" value={dur(bridge.breaks)} />
              <Row label="Comms excluded" value={dur(bridge.comms)} />
            </ul>
          ) : null}
          <p className="mt-3 text-xs text-muted">
            OEE = good count × ideal cycle / loading time. The three factors multiply to the same number. Performance is not capped.
          </p>
        </Panel>
      </div>

      <Panel title="PLC tags" action={<span className="text-xs text-muted">Read only</span>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 font-medium">Tag</th>
                <th className="py-2 font-medium">Address</th>
                <th className="py-2 font-medium">Value</th>
                <th className="py-2 font-medium">Unit</th>
                <th className="py-2 font-medium">Poll</th>
              </tr>
            </thead>
            <tbody>
              {tags.map((tag) => (
                <tr key={tag.id} className="border-t border-border">
                  <td className="py-2">
                    <span className="font-mono text-xs">{tag.name}</span>
                    <span className="block text-xs text-muted">{tag.description}</span>
                  </td>
                  <td className="py-2 font-mono text-xs text-muted">{tag.address}</td>
                  <td className="py-2 font-mono tabular-nums">{readTag(plant, tag, live)}</td>
                  <td className="py-2 text-muted">{tag.unit || "—"}</td>
                  <td className="py-2 font-mono text-xs">{tag.pollMs} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Recent events">
          <ul className="space-y-3">
            {events.length === 0 ? <li className="text-sm text-muted">No events yet.</li> : null}
            {events.map((event) => (
              <li key={event.id} className="border-b border-border pb-2 text-sm last:border-0">
                <div className="flex justify-between gap-3">
                  <span className="font-medium">{event.category}</span>
                  <span className="font-mono text-xs text-muted">{plantClock(event.startSec)}</span>
                </div>
                <p className="text-muted">{event.reason}</p>
                <p className="text-xs text-faint">
                  {event.availabilityLoss ? "Availability" : "Performance"} · {dur((event.endSec ?? plant.elapsedSec) - event.startSec)}
                  {event.endSec == null ? " · open" : ""}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Declare a stop">
          <p className="mb-3 text-sm text-muted">Stops the machine until someone releases it. The PLC is not written; this is the supervisory record.</p>
          <div className="space-y-3">
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)} disabled={!allowed}>
                {plant.categories.map((c) => (
                  <option key={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Reason">
              <TextInput value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What did the operator see?" disabled={!allowed} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="copper"
                disabled={!allowed || !cfg.enabled}
                onClick={() => {
                  declareStop(cfg.id, category, reason);
                  setReason("");
                }}
              >
                Declare stop
              </Button>
              <Button variant="ghost" disabled={!live.hold} onClick={() => releaseStop(cfg.id)}>
                Release
              </Button>
            </div>
            {live.hold ? <p className="text-xs text-copper">Hold active · {live.hold.category}</p> : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Stat({ label, value, hint, warn }: { label: string; value: string; hint: string; warn?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 font-mono text-3xl tabular-nums ${warn ? "text-copper" : ""}`}>{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </li>
  );
}

function about(kind: MachineKind, batch: number, carton: number, pallet: number): string {
  switch (kind) {
    case "mixing":
      return `Batch process. One good batch releases ${batch} bottles into the premix tank. It is not one finished unit.`;
    case "filling":
      return "Counts bottles. Ideal cycle is configured separately from the speed the machine is actually running.";
    case "capper":
      return "Cap-missing rejects leave the filler count but do not become capped bottles.";
    case "packing":
      return `${carton} bottles make one carton. OEE for this machine is in cartons.`;
    case "palletizing":
      return `${pallet} cartons close one pallet. This is the default line boundary.`;
    default:
      return "";
  }
}

function kpis(
  kind: MachineKind,
  live: { total: number; good: number; reject: number; speedPerMin: number; cycleSec: number; batchProgress: number; pallets: number; layer: number; palletCartons: number; telemetry: Record<string, number>; blockedSec: number },
  ideal: number,
  bpp: number,
) {
  const rejectRate = live.total > 0 ? live.reject / live.total : 0;
  if (kind === "mixing") {
    return [
      { label: "Batches released", value: int(live.good) },
      { label: "Batch rejection", value: pct(live.total > 0 ? rejectRate : null) },
      { label: "Batch progress", value: `${int(live.batchProgress)} / ${PHYS.batchSec}s` },
      { label: "Time blocked", value: dur(live.blockedSec) },
      { label: "Tank", value: `${int(live.telemetry.volume ?? 0)} L` },
      { label: "Temperature", value: `${num(live.telemetry.temp ?? 0, 1)} °C` },
      { label: "Agitator", value: `${num(live.telemetry.current ?? 0, 1)} A` },
      { label: "Recipe compliance", value: pct(live.total > 0 ? live.good / live.total : null) },
    ];
  }
  if (kind === "filling") {
    return [
      { label: "Speed", value: `${num(live.speedPerMin, 0)} bpm` },
      { label: "Ideal speed", value: `${num(ideal > 0 ? 60 / ideal : 0, 0)} bpm` },
      { label: "Cycle", value: `${num(live.cycleSec, 2)} s` },
      { label: "Reject rate", value: pct(live.total > 0 ? rejectRate : null) },
      { label: "Flow", value: `${num(live.telemetry.flow ?? 0, 1)} L/min` },
      { label: "Fill volume", value: `${num(live.telemetry.volume ?? 0, 1)} ml` },
      { label: "Good bottles", value: int(live.good) },
      { label: "Power", value: `${num(live.telemetry.kw ?? 0, 1)} kW` },
    ];
  }
  if (kind === "capper") {
    return [
      { label: "Caps applied", value: int(live.good) },
      { label: "Cap missing rate", value: pct(live.total > 0 ? rejectRate : null) },
      { label: "Speed", value: `${num(live.speedPerMin, 0)} bpm` },
      { label: "Cycle", value: `${num(live.cycleSec, 2)} s` },
      { label: "Torque", value: `${num(live.telemetry.torque ?? 0, 2)} Nm` },
      { label: "Ideal cycle", value: `${num(ideal, 2)} s` },
    ];
  }
  if (kind === "packing") {
    return [
      { label: "Good cartons", value: int(live.good) },
      { label: "Bottle equivalent", value: int(live.good * bpp) },
      { label: "Speed", value: `${num(live.speedPerMin, 1)} ctn/min` },
      { label: "Cycle", value: `${num(live.cycleSec, 1)} s` },
      { label: "Reject rate", value: pct(live.total > 0 ? rejectRate : null) },
      { label: "Film left", value: `${num(live.telemetry.film ?? 0, 0)}%` },
    ];
  }
  return [
    { label: "Pallets", value: int(live.pallets) },
    { label: "Cartons placed", value: int(live.good) },
    { label: "This pallet", value: `${int(live.palletCartons)} ctn` },
    { label: "Layer", value: `${live.layer + 1} / 4` },
    { label: "Handling rate", value: `${num(live.speedPerMin, 1)} ctn/min` },
    { label: "Cycle", value: `${num(live.cycleSec, 1)} s` },
  ];
}
