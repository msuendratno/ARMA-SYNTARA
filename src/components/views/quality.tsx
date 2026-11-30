import { PageHead, Panel } from "@/components/ui";
import { lineSnapshot, productOf } from "@/lib/oee/calc";
import { int, pct } from "@/lib/oee/format";
import { usePlant } from "@/lib/oee/store";

export function QualityView() {
  const plant = usePlant((s) => s.plant);
  const line = lineSnapshot(plant);
  const product = productOf(plant);
  const rows = plant.machinesConfig.map((cfg) => {
    const live = plant.machines.find((m) => m.id === cfg.id);
    return { cfg, live };
  });

  return (
    <div className="space-y-5">
      <PageHead
        kicker={product.sku}
        title="Quality"
        lede="Boundary quality only sees units that reached the palletizer. Line yield compares those good bottles with everything the filler started."
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Panel title="Boundary quality">
          <p className="font-mono text-4xl tabular-nums">{pct(line.oee.quality)}</p>
          <p className="mt-2 text-sm text-muted">Good / total at {line.boundaryName}</p>
        </Panel>
        <Panel title="Line yield">
          <p className="font-mono text-4xl tabular-nums">{pct(line.lineYield)}</p>
          <p className="mt-2 text-sm text-muted">{int(line.goodBottles)} finished / {int(line.fillerBottles)} filler bottles</p>
        </Panel>
        <Panel title="Batch rejection">
          <BatchNote />
        </Panel>
      </div>
      <Panel title="Rejects by machine">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 font-medium">Machine</th>
                <th className="py-2 font-medium">Good</th>
                <th className="py-2 font-medium">Reject</th>
                <th className="py-2 font-medium">Rate</th>
                <th className="py-2 font-medium">Reasons</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ cfg, live }) => (
                <tr key={cfg.id} className="border-t border-border">
                  <td className="py-2">{cfg.name}</td>
                  <td className="py-2 font-mono tabular-nums">{int(live?.good ?? 0)} {cfg.unit}</td>
                  <td className="py-2 font-mono tabular-nums">{int(live?.reject ?? 0)}</td>
                  <td className="py-2">{pct(live && live.total > 0 ? live.reject / live.total : null)}</td>
                  <td className="py-2 text-muted">
                    {live
                      ? Object.entries(live.rejectReasons)
                          .filter(([, count]) => count >= 0.5)
                          .map(([reason, count]) => `${reason} ${int(count)}`)
                          .join(" · ") || "—"
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function BatchNote() {
  const plant = usePlant((s) => s.plant);
  const mixer = plant.machines.find((m) => m.id === "mx");
  const rate = mixer && mixer.total > 0 ? mixer.reject / mixer.total : null;
  return (
    <>
      <p className="font-mono text-4xl tabular-nums">{pct(rate)}</p>
      <p className="mt-2 text-sm text-muted">{int(mixer?.reject ?? 0)} of {int(mixer?.total ?? 0)} premix batches held. A rejected batch adds no bottles to the tank.</p>
    </>
  );
}
