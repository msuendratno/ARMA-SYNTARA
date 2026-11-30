import { LineFlow } from "@/components/flow";
import { PageHead, Panel } from "@/components/ui";
import { lineSnapshot, productOf } from "@/lib/oee/calc";
import { PHYS, STATE_LABEL } from "@/lib/oee/catalog";
import { int, num } from "@/lib/oee/format";
import { usePlant } from "@/lib/oee/store";
import type { MachineState } from "@/lib/oee/types";

const STATES: MachineState[] = ["RUNNING", "IDLE", "STOPPED", "FAULT", "SETUP", "OFFLINE", "STARVED", "BLOCKED"];

export function LineView() {
  const plant = usePlant((s) => s.plant);
  const product = productOf(plant);
  const line = lineSnapshot(plant);
  const levels = [
    { label: "Premix tank", value: plant.buffers.tank, max: PHYS.tankHigh, note: "Bottles of mix waiting for the filler" },
    { label: "Uncapped bottles", value: plant.buffers.uncapped, max: PHYS.uncapMax, note: "Filler discharge, capper infeed" },
    { label: "Capped bottles", value: plant.buffers.capped, max: PHYS.capMax, note: "Capper discharge, packer infeed" },
    { label: "Carton buffer", value: plant.buffers.cartons, max: PHYS.cartonMax, note: "Packer discharge, palletizer infeed" },
  ];

  return (
    <div className="space-y-5">
      <PageHead
        kicker="Process"
        title="Line synoptic"
        lede={`${plant.line.lineName} runs premix into finished pallets of ${product.name}. ${product.bottlesPerBatch} bottles per batch, ${product.bottlesPerCarton} per carton, ${product.cartonsPerPallet} cartons per pallet.`}
      />
      <Panel title="Material flow">
        <LineFlow detailed />
      </Panel>
      <div className="grid gap-3 md:grid-cols-2">
        {levels.map((level) => (
          <Panel key={level.label} title={level.label}>
            <p className="font-mono text-3xl tabular-nums">{num(level.value, level.value >= 100 ? 0 : 1)}</p>
            <p className="mt-1 text-sm text-muted">of about {int(level.max)} before the upstream machine blocks</p>
            <div className="mt-3 h-2 rounded-full bg-surface-3">
              <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, (level.value / level.max) * 100))}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted">{level.note}</p>
          </Panel>
        ))}
      </div>
      <Panel title="How states are decided">
        <p className="text-sm text-muted">
          Starvation and blocking come from the buffers, not from a painted status. A machine stays running while it still has product and space. After eight seconds empty it is starved; after eight seconds with a full outfeed it is blocked. Communication loss is offline and is kept out of downtime. Current line note: {line.constraint}
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {STATES.map((state) => (
            <li key={state} className="rounded-md border border-border px-3 py-2 text-sm">
              <span className="font-medium">{STATE_LABEL[state]}</span>
              <span className="mt-1 block text-xs text-muted">{stateHelp(state)}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function stateHelp(state: MachineState): string {
  switch (state) {
    case "RUNNING":
      return "In cycle and making product.";
    case "IDLE":
      return "Powered, waiting under the short grace window, or the order is not released.";
    case "STOPPED":
      return "Not producing. Counts as availability loss once it is coded.";
    case "FAULT":
      return "Active fault. Availability loss, separate from a comms timeout.";
    case "SETUP":
      return "Changeover. Availability loss unless the category is marked planned.";
    case "OFFLINE":
      return "Driver has no session. Excluded from loading time.";
    case "STARVED":
      return "Upstream has not delivered. Performance loss, not a breakdown.";
    case "BLOCKED":
      return "Downstream cannot take product. Performance loss.";
    default:
      return "";
  }
}
