import { PageHead } from "@/components/ui";
import { lineSnapshot, machineOee, pareto, productOf } from "@/lib/oee/calc";
import { dur, int, pct, plantClock, plantDate, shiftLetter } from "@/lib/oee/format";
import { useOperator, usePlant } from "@/lib/oee/store";

export function ReportsView() {
  const plant = usePlant((s) => s.plant);
  const operator = useOperator();
  const line = lineSnapshot(plant);
  const product = productOf(plant);
  const losses = pareto(plant).slice(0, 6);

  function download() {
    const header = ["machine", "category", "reason", "start", "seconds", "availability_loss", "comment"];
    const lines = plant.events.map((event) => {
      const name = plant.machinesConfig.find((m) => m.id === event.machineId)?.name ?? event.machineId;
      const seconds = (event.endSec ?? plant.elapsedSec) - event.startSec;
      return [name, event.category, event.reason, plantClock(event.startSec), String(Math.round(seconds)), event.availabilityLoss ? "yes" : "no", event.comment]
        .map((cell) => `"${cell.replaceAll('"', "'")}"`)
        .join(",");
    });
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${plant.order.id}-downtime.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <PageHead
        kicker="Shift pack"
        title="Report"
        lede="Print this sheet or take the downtime list with you. Numbers are the live shift, not a stored PDF."
        action={
          <div className="no-print flex gap-2">
            <button type="button" className="h-11 rounded-md bg-primary px-4 text-sm font-medium text-primary-ink" onClick={() => window.print()}>
              Print
            </button>
            <button type="button" className="h-11 rounded-md border border-border px-4 text-sm" onClick={download}>
              Downtime CSV
            </button>
          </div>
        }
      />
      <article className="rounded-lg bg-paper p-5 text-ink sm:p-8">
        <p className="font-mono text-xs">ARMA LineOS · {plant.line.plant}</p>
        <h2 className="mt-1 text-2xl font-semibold">{plant.line.lineName} shift report</h2>
        <p className="mt-1 text-sm">
          {plantDate(plant.elapsedSec)} · Shift {shiftLetter(plant.elapsedSec)} · as of {plantClock(plant.elapsedSec)} · {operator.name}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Figure label="Line OEE" value={pct(line.oee.oee)} />
          <Figure label="Availability" value={pct(line.oee.availability)} />
          <Figure label="Performance" value={pct(line.oee.performance)} />
          <Figure label="Quality" value={pct(line.oee.quality)} />
        </div>
        <p className="mt-4 text-sm">
          Order {plant.order.id} · {product.name} · {int(line.goodBottles)} / {int(plant.order.targetBottles)} good bottles · boundary {line.boundaryName}.
          Loading time {dur(line.oee.plannedSec)}. Line yield {pct(line.lineYield)}.
        </p>
        <h3 className="mt-6 text-sm font-semibold">Top availability losses</h3>
        <ul className="mt-2 text-sm">
          {losses.map((loss) => (
            <li key={loss.category} className="flex justify-between border-b border-ink/10 py-1">
              <span>{loss.category}</span>
              <span className="font-mono">{dur(loss.sec)}</span>
            </li>
          ))}
        </ul>
        <h3 className="mt-6 text-sm font-semibold">Machines</h3>
        <ul className="mt-2 text-sm">
          {plant.machinesConfig.map((cfg) => {
            const result = machineOee(plant, cfg.id);
            const live = plant.machines.find((m) => m.id === cfg.id);
            return (
              <li key={cfg.id} className="flex justify-between gap-3 border-b border-ink/10 py-1">
                <span>{cfg.name} · {live?.state.toLowerCase()}</span>
                <span className="font-mono">{pct(result?.oee ?? null)} · {int(live?.good ?? 0)} {cfg.unit}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 text-xs">
          OEE is not an average of machine scores. Performance above 100% is shown, not clamped. Communication loss is excluded from downtime.
        </p>
      </article>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs opacity-70">{label}</p>
      <p className="font-mono text-2xl tabular-nums">{value}</p>
    </div>
  );
}
