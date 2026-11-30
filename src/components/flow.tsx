import { Link } from "@tanstack/react-router";
import { bottleFactor, machineOee, productOf } from "@/lib/oee/calc";
import { PHYS } from "@/lib/oee/catalog";
import { int, num, pct } from "@/lib/oee/format";
import { usePlant } from "@/lib/oee/store";
import { StatePill } from "./ui";

const ORDER = ["mx", "fl", "cp", "pk", "pl"] as const;

export function LineFlow({ detailed = false }: { detailed?: boolean }) {
  const plant = usePlant((s) => s.plant);
  const product = productOf(plant);
  const buffers = [
    { after: "mx", label: "Premix tank", value: plant.buffers.tank, max: PHYS.tankHigh, unit: "btl" },
    { after: "fl", label: "Uncapped", value: plant.buffers.uncapped, max: PHYS.uncapMax, unit: "btl" },
    { after: "cp", label: "Capped", value: plant.buffers.capped, max: PHYS.capMax, unit: "btl" },
    { after: "pk", label: "Cartons", value: plant.buffers.cartons, max: PHYS.cartonMax, unit: "ctn" },
  ];

  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-max items-stretch gap-2">
        {ORDER.map((id) => {
          const cfg = plant.machinesConfig.find((m) => m.id === id);
          const live = plant.machines.find((m) => m.id === id);
          const oee = machineOee(plant, id);
          const buffer = buffers.find((b) => b.after === id);
          if (!cfg || !live) return null;
          const factor = bottleFactor(plant, id);
          return (
            <div key={id} className="flex items-stretch gap-2">
              <Link
                to="/machines/$machineId"
                params={{ machineId: id }}
                className="flex w-44 flex-col rounded-lg border border-border bg-surface-2 p-3 hover:border-primary"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{cfg.name}</p>
                </div>
                <div className="mt-2">
                  <StatePill state={live.state} disabled={!cfg.enabled} />
                </div>
                <p className="mt-3 font-mono text-2xl tabular-nums text-fg">{pct(oee?.oee ?? null)}</p>
                <p className="text-xs text-muted">Machine OEE</p>
                <p className="mt-2 font-mono text-sm tabular-nums">
                  {num(live.speedPerMin, live.speedPerMin >= 20 ? 0 : 1)} {cfg.unit}/min
                </p>
                {detailed ? (
                  <p className="mt-1 text-xs text-muted">
                    Good {int(live.good)} {cfg.unit}
                    {id !== "fl" && id !== "cp" ? ` · ${int(live.good * factor)} btl` : ""}
                  </p>
                ) : null}
                {id === "mx" ? (
                  <p className="mt-1 text-xs text-muted">Batch {int(live.batchProgress)}s / {int(PHYS.batchSec)}s</p>
                ) : null}
                {id === "pl" ? (
                  <p className="mt-1 text-xs text-muted">
                    Pallet {live.pallets} · layer {live.layer + 1}/4 · {int(live.palletCartons)}/{product.cartonsPerPallet} ctn
                  </p>
                ) : null}
              </Link>
              {buffer ? (
                <div className="flex w-16 flex-col justify-center">
                  <p className="text-center text-xs text-muted">{buffer.label}</p>
                  <div className="mx-auto mt-2 h-16 w-3 overflow-hidden rounded-full bg-surface-3">
                    <div
                      className="w-3 rounded-full bg-primary"
                      style={{ height: `${Math.max(6, Math.min(100, (buffer.value / buffer.max) * 100))}%`, marginTop: `${100 - Math.max(6, Math.min(100, (buffer.value / buffer.max) * 100))}%` }}
                    />
                  </div>
                  <p className="mt-1 text-center font-mono text-xs tabular-nums">{int(buffer.value)}</p>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
