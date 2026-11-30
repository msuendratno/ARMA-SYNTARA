import { lineSnapshot, machineOee, performanceWarnings, splitLoss } from "../src/lib/oee/calc";
import { initialPlant } from "../src/lib/oee/simulate";

const t0 = Date.now();
const plant = initialPlant();
console.log("build ms", Date.now() - t0);
console.log("elapsed", plant.elapsedSec, "events", plant.events.length, "alarms", plant.alarms.length);
console.log("buffers", plant.buffers);
for (const m of plant.machines) {
  const oee = machineOee(plant, m.id);
  const split = splitLoss(plant, m.id);
  const eventLoss = plant.events
    .filter((e) => e.machineId === m.id && e.availabilityLoss)
    .reduce((s, e) => s + ((e.endSec ?? plant.elapsedSec) - e.startSec), 0);
  console.log(
    m.id,
    m.state,
    "tot",
    m.total.toFixed(1),
    "good",
    m.good.toFixed(1),
    "rej",
    m.reject.toFixed(1),
    "run",
    m.runSec,
    "loss",
    m.lossSec,
    "ev",
    eventLoss,
    "starved",
    m.starvedSec,
    "block",
    m.blockedSec,
    "idle",
    m.idleSec,
    "off",
    m.offlineSec,
    "brk",
    m.breakSec,
    "A",
    oee?.availability?.toFixed(3),
    "P",
    oee?.performance?.toFixed(3),
    "Q",
    oee?.quality?.toFixed(3),
    "O",
    oee?.oee?.toFixed(3),
    "warn",
    oee?.performanceWarning,
    "split",
    split.availLoss,
    split.plannedExclusion,
  );
}
const line = lineSnapshot(plant);
console.log("LINE", {
  boundary: line.boundaryName,
  good: line.goodBottles.toFixed(0),
  total: line.totalBottles.toFixed(0),
  yield: line.lineYield?.toFixed(3),
  A: line.oee.availability?.toFixed(3),
  P: line.oee.performance?.toFixed(3),
  Q: line.oee.quality?.toFixed(3),
  O: line.oee.oee?.toFixed(3),
  planned: line.oee.plannedSec,
  op: line.oee.operatingSec,
});
console.log("warnings", performanceWarnings(plant));
console.log("open events", plant.events.filter((e) => e.endSec == null).map((e) => [e.machineId, e.category, e.state]));
console.log("open alarms", plant.alarms.filter((a) => a.endSec == null));
console.log("pallets", plant.machines.find((m) => m.id === "pl")?.pallets);
console.log(line.constraint);
