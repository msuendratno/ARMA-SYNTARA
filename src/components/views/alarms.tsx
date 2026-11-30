import { Button, PageHead, Panel, StatePill } from "@/components/ui";
import { dur, plantClock } from "@/lib/oee/format";
import { usePlant } from "@/lib/oee/store";
import type { MachineState } from "@/lib/oee/types";

export function AlarmsView() {
  const plant = usePlant((s) => s.plant);
  const acknowledge = usePlant((s) => s.acknowledge);
  const active = plant.alarms.filter((a) => a.endSec == null);
  const history = plant.alarms.filter((a) => a.endSec != null).slice().reverse();

  return (
    <div className="space-y-5">
      <PageHead
        kicker="Exceptions"
        title="Alarms"
        lede="Critical alarms follow machine stops. Warnings can stay up while the machine keeps running. Acknowledging does not write a reset to the PLC."
      />
      <Panel title={`Active · ${active.length}`}>
        {active.length === 0 ? <p className="text-sm text-muted">No active alarms.</p> : null}
        <ul className="divide-y divide-border">
          {active.map((alarm) => {
            const machine = plant.machinesConfig.find((m) => m.id === alarm.machineId);
            const live = plant.machines.find((m) => m.id === alarm.machineId);
            return (
              <li key={alarm.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm text-copper">{alarm.code} · {alarm.severity}</p>
                  <p className="text-sm">{alarm.message}</p>
                  <p className="text-xs text-muted">{machine?.name} · since {plantClock(alarm.startSec)} · {dur(plant.elapsedSec - alarm.startSec)}</p>
                </div>
                {live ? <StatePill state={live.state as MachineState} /> : null}
                <Button variant="ghost" disabled={alarm.acknowledged} onClick={() => acknowledge(alarm.id)}>
                  {alarm.acknowledged ? "Acked" : "Acknowledge"}
                </Button>
              </li>
            );
          })}
        </ul>
      </Panel>
      <Panel title="History this shift">
        <ul className="divide-y divide-border">
          {history.slice(0, 30).map((alarm) => {
            const machine = plant.machinesConfig.find((m) => m.id === alarm.machineId);
            return (
              <li key={alarm.id} className="py-3 text-sm">
                <span className="font-mono text-xs text-muted">{alarm.code}</span> {alarm.message}
                <span className="block text-xs text-faint">
                  {machine?.name} · {plantClock(alarm.startSec)}–{alarm.endSec != null ? plantClock(alarm.endSec) : "open"} · {alarm.acknowledged ? "acked" : "not acked"}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
