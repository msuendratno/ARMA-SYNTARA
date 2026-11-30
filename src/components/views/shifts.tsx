import { PageHead, Panel } from "@/components/ui";
import { boundaryId, currentAsArchive, lineIdealCycle, lineSnapshot, rollup, splitLoss } from "@/lib/oee/calc";
import { BREAKS, SHIFT_LEN } from "@/lib/oee/catalog";
import { clockFromShift, dur, int, pct, plantClock, shiftLetter } from "@/lib/oee/format";
import { usePlant } from "@/lib/oee/store";

export function ShiftsView() {
  const plant = usePlant((s) => s.plant);
  const line = lineSnapshot(plant);
  const id = boundaryId(plant);
  const live = plant.machines.find((m) => m.id === id);
  const split = id ? splitLoss(plant, id) : { availLoss: 0, plannedExclusion: 0 };
  const pos = ((plant.elapsedSec % SHIFT_LEN) / SHIFT_LEN) * 100;
  const week = rollup(plant.archives.filter((a) => a.dayAgo <= 6).concat(currentAsArchive(plant)), lineIdealCycle(plant));
  const days = [1, 2, 3].map((dayAgo) => ({
    dayAgo,
    rows: plant.archives.filter((a) => a.dayAgo === dayAgo),
  }));

  return (
    <div className="space-y-5">
      <PageHead
        kicker={`${shiftLetter(plant.elapsedSec)} · ${plantClock(plant.elapsedSec)}`}
        title="Shift and calendar"
        lede="Shift A 06:00–14:00, B 14:00–22:00, C 22:00–06:00. Rest is 10 minutes at 08:00. Meal is 30 minutes at 10:30. Both are outside loading time."
      />
      <Panel title="This shift">
        <div className="relative h-10 rounded-md bg-surface-3">
          {BREAKS.map((item) => (
            <div
              key={item.name}
              className="absolute inset-y-0 bg-copper/40"
              style={{ left: `${(item.start / SHIFT_LEN) * 100}%`, width: `${((item.end - item.start) / SHIFT_LEN) * 100}%` }}
              title={item.name}
            />
          ))}
          <div className="absolute inset-y-0 w-0.5 bg-primary" style={{ left: `${pos}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">Copper marks planned breaks. The mark is now.</p>
        <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
          <Item label="Elapsed" value={dur(plant.elapsedSec)} />
          <Item label="Breaks excluded" value={dur(live?.breakSec ?? 0)} />
          <Item label="Communication excluded" value={dur(live?.offlineSec ?? 0)} />
          <Item label="Planned category excluded" value={dur(split.plannedExclusion)} />
          <Item label="Availability loss" value={dur(split.availLoss)} />
          <Item label="Loading time" value={dur(line.oee.plannedSec)} />
          <Item label="Operating time" value={dur(line.oee.operatingSec)} />
          <Item label="Shift OEE" value={pct(line.oee.oee)} />
        </dl>
      </Panel>
      <div className="grid gap-3 md:grid-cols-3">
        <Panel title="Shift A"><p className="text-sm text-muted">06:00–14:00 · current pattern when the clock is in this window.</p></Panel>
        <Panel title="Shift B"><p className="text-sm text-muted">14:00–22:00 · same break offsets from the shift start.</p></Panel>
        <Panel title="Shift C"><p className="text-sm text-muted">22:00–06:00 · seven-day rollup is slightly lower on nights in the archive.</p></Panel>
      </div>
      <Panel title="Seven-day line OEE">
        <p className="font-mono text-4xl tabular-nums">{pct(week.oee)}</p>
        <p className="mt-2 text-sm text-muted">
          A {pct(week.availability)} · P {pct(week.performance)} · Q {pct(week.quality)}. Summed bottles and summed loading time, including the live shift. Yesterday starts below.
        </p>
      </Panel>
      <Panel title="Recent shifts">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 font-medium">When</th>
                <th className="py-2 font-medium">Shift</th>
                <th className="py-2 font-medium">Good bottles</th>
                <th className="py-2 font-medium">OEE</th>
                <th className="py-2 font-medium">Top loss</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-border">
                <td className="py-2">Today</td>
                <td className="py-2">{shiftLetter(plant.elapsedSec)}</td>
                <td className="py-2 font-mono tabular-nums">{int(line.goodBottles)}</td>
                <td className="py-2">{pct(line.oee.oee)}</td>
                <td className="py-2">Live</td>
              </tr>
              {days.flatMap((day) =>
                day.rows.map((row) => {
                  const result = rollup([row], lineIdealCycle(plant));
                  return (
                    <tr key={`${row.dayAgo}-${row.shift}`} className="border-t border-border">
                      <td className="py-2">{row.dayAgo === 1 ? "Yesterday" : `${row.dayAgo} days ago`}</td>
                      <td className="py-2">{row.shift} · {clockFromShift(row.shift === "A" ? 0 : row.shift === "B" ? 8 * 3600 : 16 * 3600)}</td>
                      <td className="py-2 font-mono tabular-nums">{int(row.goodBottles)}</td>
                      <td className="py-2">{pct(result.oee)}</td>
                      <td className="py-2">{row.topLoss}</td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="font-mono tabular-nums">{value}</dd>
    </div>
  );
}
