import { PageHead, Panel } from "@/components/ui";
import { PROTOCOL_LABEL } from "@/lib/oee/catalog";
import { dur, plantClock } from "@/lib/oee/format";
import { usePlant } from "@/lib/oee/store";
import type { LinkStatus } from "@/lib/oee/types";

const TONE: Record<LinkStatus, string> = {
  connected: "text-primary",
  reconnecting: "text-copper",
  offline: "text-danger",
  standby: "text-muted",
};

export function ConnectivityView() {
  const plant = usePlant((s) => s.plant);
  const protocols = Object.entries(PROTOCOL_LABEL);

  return (
    <div className="space-y-5">
      <PageHead
        kicker="Drivers"
        title="Connectivity"
        lede="Each protocol is its own driver: address, port, poll, timeout, and reconnect. This station is in simulation, so the drivers are supervising a soft line instead of plant PLCs. Acquisition is read-only."
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {protocols.map(([id, label]) => {
          const bound = plant.connections.filter((c) => c.protocol === id && c.status !== "standby");
          return (
            <Panel key={id} title={label}>
              <p className="text-sm text-muted">{bound.length > 0 ? `${bound.length} bound` : "Loaded, not bound"}</p>
              <p className="mt-2 font-mono text-xs text-faint">{bound.map((c) => c.endpoint).join(" · ") || "Waiting for a channel"}</p>
            </Panel>
          );
        })}
      </div>
      <Panel title="Sessions">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 font-medium">Channel</th>
                <th className="py-2 font-medium">Protocol</th>
                <th className="py-2 font-medium">Endpoint</th>
                <th className="py-2 font-medium">Status</th>
                <th className="py-2 font-medium">Latency</th>
                <th className="py-2 font-medium">Polls</th>
                <th className="py-2 font-medium">Errors</th>
                <th className="py-2 font-medium">Buffer</th>
              </tr>
            </thead>
            <tbody>
              {plant.connections.map((link) => (
                <tr key={link.id} className="border-t border-border">
                  <td className="py-2">{link.name}</td>
                  <td className="py-2">{PROTOCOL_LABEL[link.protocol]}</td>
                  <td className="py-2 font-mono text-xs">{link.endpoint}</td>
                  <td className={`py-2 capitalize ${TONE[link.status]}`}>{link.status}</td>
                  <td className="py-2 font-mono tabular-nums">{link.status === "standby" ? "—" : `${link.latencyMs} ms`}</td>
                  <td className="py-2 font-mono tabular-nums">{link.polls}</td>
                  <td className="py-2 font-mono tabular-nums">{link.errors}</td>
                  <td className="py-2 font-mono tabular-nums">{link.buffered}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          On timeout the driver retries, buffers samples, and raises a data-quality event. Those seconds are removed from loading time. They are not mechanical downtime.
        </p>
      </Panel>
      <Panel title="Data quality">
        {plant.qualityEvents.length === 0 ? <p className="text-sm text-muted">No communication gaps this shift.</p> : null}
        <ul className="divide-y divide-border">
          {plant.qualityEvents.map((event) => {
            const machine = plant.machinesConfig.find((m) => m.id === event.machineId);
            return (
              <li key={event.id} className="py-3 text-sm">
                <p className="font-medium">{machine?.name}</p>
                <p className="text-muted">{event.message}</p>
                <p className="font-mono text-xs text-faint">
                  {plantClock(event.startSec)} · {dur((event.endSec ?? plant.elapsedSec) - event.startSec)}
                  {event.endSec == null ? " · open" : " · restored"}
                </p>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
