import {
  BREAKS,
  CATEGORIES,
  MACHINES,
  OPERATORS,
  ORDER,
  PHYS,
  PRODUCTS,
  SEED_ELAPSED,
  SHIFT_LEN,
  buildConnections,
  buildTags,
} from "./catalog";
import type {
  AlarmEvent,
  DowntimeEvent,
  Hold,
  HourPoint,
  MachineLive,
  MachineState,
  PlantState,
  ShiftArchive,
} from "./types";

type Rng = (() => number) | null;
type Mode = "normal" | "break" | "offline" | "disabled";

const FAULTS: Record<string, { code: string; message: string; category: string }[]> = {
  mx: [
    { code: "MX-12", message: "Agitator overload", category: "Electrical Failure" },
    { code: "MX-07", message: "Load cell out of range", category: "Sensor Failure" },
    { code: "MX-03", message: "Premix temperature high", category: "Quality Adjustment" },
  ],
  fl: [
    { code: "FL-21", message: "Nozzle 3 no product", category: "Material Shortage" },
    { code: "FL-04", message: "Infeed starwheel jam", category: "Conveyor Jam" },
    { code: "FL-18", message: "Filler bowl level low", category: "Mechanical Failure" },
  ],
  cp: [
    { code: "CP-11", message: "Cap sorter empty", category: "Material Shortage" },
    { code: "CP-06", message: "Chuck torque fault", category: "Quality Adjustment" },
    { code: "CP-02", message: "Cap chute jam", category: "Mechanical Failure" },
  ],
  pk: [
    { code: "PK-09", message: "Carton magazine empty", category: "Material Shortage" },
    { code: "PK-14", message: "Film break", category: "Material Shortage" },
    { code: "PK-05", message: "Flap jam at discharge", category: "Conveyor Jam" },
  ],
  pl: [
    { code: "PL-08", message: "Robot fault — gripper", category: "Mechanical Failure" },
    { code: "PL-03", message: "Pallet dispenser empty", category: "Material Shortage" },
    { code: "PL-16", message: "Layer confirm timeout", category: "Sensor Failure" },
  ],
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rand(rng: Rng): number {
  return rng ? rng() : Math.random();
}

function isAvailLoss(state: MachineState): boolean {
  return state === "FAULT" || state === "STOPPED" || state === "SETUP";
}

export function breakAt(elapsed: number): string | null {
  const t = elapsed % SHIFT_LEN;
  for (const item of BREAKS) {
    if (t >= item.start && t < item.end) return item.name;
  }
  return null;
}

function setupLimit(id: string): number {
  return id === "mx" ? 8 * 60 : 12 * 60;
}

function emptyMachine(id: string): MachineLive {
  return {
    id,
    state: "IDLE",
    stateSince: 0,
    total: 0,
    good: 0,
    reject: 0,
    speedPerMin: 0,
    cycleSec: 0,
    runSec: 0,
    lossSec: 0,
    starvedSec: 0,
    blockedSec: 0,
    idleSec: 0,
    offlineSec: 0,
    breakSec: 0,
    disabledSec: 0,
    batchProgress: 0,
    pallets: 0,
    palletCartons: 0,
    layer: 0,
    starveTimer: 0,
    blockTimer: 0,
    hold: null,
    openLossId: null,
    openPerfId: null,
    activeAlarmId: null,
    alarmCode: null,
    telemetry: {},
    rejectReasons: {},
  };
}

function emptyHours(): HourPoint[] {
  return Array.from({ length: 8 }, (_, hour) => ({
    hour,
    byMachine: Object.fromEntries(
      MACHINES.map((m) => [m.id, { good: 0, total: 0, planned: 0, operating: 0 }]),
    ),
  }));
}

function emptyPlant(): PlantState {
  return {
    version: 1,
    elapsedSec: 0,
    seq: 1,
    line: {
      plant: "Cikarang Beverage Plant",
      lineName: "Bottling Line B1",
      lineCode: "B1",
      boundary: "palletizer",
      idealBottlesPerHour: 7200,
      referenceUnit: "bottle",
    },
    machinesConfig: MACHINES.map((m) => ({ ...m })),
    tags: buildTags(),
    products: PRODUCTS.map((p) => ({ ...p })),
    order: { ...ORDER },
    categories: CATEGORIES.map((c) => ({ ...c })),
    operators: OPERATORS.map((o) => ({ ...o })),
    sessionOperatorId: "op-budi",
    locked: false,
    machines: MACHINES.map((m) => emptyMachine(m.id)),
    buffers: { tank: 2400, uncapped: 36, capped: 42, cartons: 10 },
    events: [],
    alarms: [],
    qualityEvents: [],
    connections: buildConnections(),
    hours: emptyHours(),
    archives: [],
  };
}

function product(s: PlantState) {
  return s.products.find((p) => p.id === s.order.productId) ?? s.products[0];
}

function machine(s: PlantState, id: string): MachineLive {
  const found = s.machines.find((m) => m.id === id);
  if (!found) throw new Error(`Missing machine ${id}`);
  return found;
}

function bumpReason(m: MachineLive, reason: string, amount: number) {
  if (amount <= 0) return;
  m.rejectReasons[reason] = (m.rejectReasons[reason] ?? 0) + amount;
}

function closeEvent(s: PlantState, id: string | null, at: number) {
  if (!id) return;
  const event = s.events.find((e) => e.id === id);
  if (event && event.endSec == null) event.endSec = at;
}

function closeAlarm(s: PlantState, m: MachineLive, at: number) {
  if (!m.activeAlarmId) return;
  const alarm = s.alarms.find((a) => a.id === m.activeAlarmId);
  if (alarm && alarm.endSec == null) alarm.endSec = at;
  m.activeAlarmId = null;
  m.alarmCode = null;
}

function openLoss(s: PlantState, m: MachineLive, at: number) {
  const hold = m.hold;
  const category = m.state === "SETUP" ? "Changeover" : (hold?.category ?? "Unassigned");
  const reason =
    m.state === "SETUP" ? "Changeover to Armaqua 600 ml" : (hold?.reason ?? "Unspecified stop");
  const id = `e${s.seq++}`;
  const event: DowntimeEvent = {
    id,
    machineId: m.id,
    category,
    reason,
    state: m.state,
    startSec: at,
    endSec: null,
    availabilityLoss: true,
    comment: "",
  };
  s.events.push(event);
  m.openLossId = id;
  if (m.state === "FAULT" || m.state === "STOPPED") {
    const code = hold?.alarmCode ?? "AL-00";
    const alarm: AlarmEvent = {
      id: `a${s.seq++}`,
      machineId: m.id,
      code,
      message: reason,
      severity: "critical",
      startSec: at,
      endSec: null,
      acknowledged: false,
    };
    s.alarms.push(alarm);
    m.activeAlarmId = alarm.id;
    m.alarmCode = code;
  }
}

function openPerf(s: PlantState, m: MachineLive, at: number) {
  const starved = m.state === "STARVED";
  const id = `e${s.seq++}`;
  s.events.push({
    id,
    machineId: m.id,
    category: starved ? "Upstream Starvation" : "Downstream Blocking",
    reason: starved ? "Waiting for upstream material" : "Downstream cannot accept product",
    state: m.state,
    startSec: at,
    endSec: null,
    availabilityLoss: false,
    comment: "",
  });
  m.openPerfId = id;
}

function apply(s: PlantState, m: MachineLive, next: MachineState, mode: Mode) {
  if (mode === "disabled") m.disabledSec += 1;
  else if (mode === "offline") m.offlineSec += 1;
  else if (mode === "break") m.breakSec += 1;
  else if (next === "RUNNING") m.runSec += 1;
  else if (next === "STARVED") m.starvedSec += 1;
  else if (next === "BLOCKED") m.blockedSec += 1;
  else if (next === "IDLE") m.idleSec += 1;
  else m.lossSec += 1;

  const hour = Math.min(7, Math.floor(Math.max(0, s.elapsedSec - 1) / 3600));
  const slot = s.hours[hour]?.byMachine[m.id];
  if (slot && mode === "normal") {
    slot.planned += 1;
    if (!isAvailLoss(next)) slot.operating += 1;
  }

  if (m.state === next) return;
  const at = Math.max(0, s.elapsedSec - 1);
  if (isAvailLoss(m.state)) {
    closeEvent(s, m.openLossId, at);
    m.openLossId = null;
    closeAlarm(s, m, at);
  }
  if (m.state === "STARVED" || m.state === "BLOCKED") {
    closeEvent(s, m.openPerfId, at);
    m.openPerfId = null;
  }
  m.state = next;
  m.stateSince = at;
  if (isAvailLoss(next)) openLoss(s, m, at);
  if (next === "STARVED" || next === "BLOCKED") openPerf(s, m, at);
}

function waitState(m: MachineLive, kind: "starve" | "block"): MachineState {
  if (kind === "starve") {
    m.starveTimer += 1;
    m.blockTimer = 0;
    return m.starveTimer >= 8 ? "STARVED" : "IDLE";
  }
  m.blockTimer += 1;
  m.starveTimer = 0;
  return m.blockTimer >= 8 ? "BLOCKED" : "IDLE";
}

function clearWait(m: MachineLive) {
  m.starveTimer = 0;
  m.blockTimer = 0;
}

function startHold(m: MachineLive, hold: Hold) {
  m.hold = hold;
}

function maybeDisturb(s: PlantState, m: MachineLive, rng: Rng) {
  if (m.hold) return;
  const roll = rand(rng);
  if (roll < 0.000045) {
    const list = FAULTS[m.id];
    const pick = list[Math.floor(rand(rng) * list.length)];
    const unassigned = rand(rng) < 0.28;
    const duration = 45 + Math.floor(rand(rng) * 160);
    startHold(m, {
      state: "FAULT",
      until: s.elapsedSec + duration,
      category: unassigned ? "Unassigned" : pick.category,
      reason: pick.message,
      manual: false,
      alarmCode: pick.code,
    });
    return;
  }
  if (roll < 0.00014) {
    const duration = 15 + Math.floor(rand(rng) * 35);
    const unassigned = rand(rng) < 0.4;
    startHold(m, {
      state: "STOPPED",
      until: s.elapsedSec + duration,
      category: unassigned ? "Unassigned" : "Conveyor Jam",
      reason: unassigned ? "Unplanned stop — reason not coded" : "Conveyor jam",
      manual: false,
      alarmCode: "ST-04",
    });
  }
}

function runMixer(s: PlantState, m: MachineLive, rng: Rng): MachineState {
  const batchYield = product(s).bottlesPerBatch;
  if (m.batchProgress <= 0 && s.buffers.tank >= PHYS.tankHigh) {
    m.speedPerMin = 0;
    return waitState(m, "block");
  }
  clearWait(m);
  m.batchProgress += 1;
  m.speedPerMin = 60 / PHYS.batchSec;
  m.cycleSec = m.batchProgress;
  if (m.batchProgress >= PHYS.batchSec) {
    m.total += 1;
    if (rand(rng) < 0.035) {
      m.reject += 1;
      bumpReason(m, "Batch out of spec", 1);
    } else {
      m.good += 1;
      s.buffers.tank += batchYield;
    }
    m.batchProgress = 0;
    m.cycleSec = PHYS.batchSec;
  }
  return "RUNNING";
}

function runFiller(s: PlantState, m: MachineLive): MachineState {
  const space = PHYS.uncapMax - s.buffers.uncapped;
  if (s.buffers.tank <= 0.25) {
    m.speedPerMin = 0;
    return waitState(m, "starve");
  }
  if (space <= 0.25) {
    m.speedPerMin = 0;
    return waitState(m, "block");
  }
  clearWait(m);
  const rate = Math.min(PHYS.fillPerSec, s.buffers.tank, space);
  const reject = rate * 0.009;
  const good = rate - reject;
  s.buffers.tank -= rate;
  s.buffers.uncapped += good;
  m.total += rate;
  m.good += good;
  m.reject += reject;
  bumpReason(m, "Underfill", reject);
  m.speedPerMin = rate * 60;
  m.cycleSec = rate > 0 ? 1 / rate : m.cycleSec;
  return "RUNNING";
}

function runCapper(s: PlantState, m: MachineLive): MachineState {
  const space = PHYS.capMax - s.buffers.capped;
  if (s.buffers.uncapped <= 0.25) {
    m.speedPerMin = 0;
    return waitState(m, "starve");
  }
  if (space <= 0.25) {
    m.speedPerMin = 0;
    return waitState(m, "block");
  }
  clearWait(m);
  const rate = Math.min(PHYS.capPerSec, s.buffers.uncapped, space);
  const missing = rate * 0.012;
  const good = rate - missing;
  s.buffers.uncapped -= rate;
  s.buffers.capped += good;
  m.total += rate;
  m.good += good;
  m.reject += missing;
  bumpReason(m, "Cap missing", missing);
  m.speedPerMin = rate * 60;
  m.cycleSec = rate > 0 ? 1 / rate : m.cycleSec;
  return "RUNNING";
}

function runPacker(s: PlantState, m: MachineLive): MachineState {
  const bpp = Math.max(1, product(s).bottlesPerCarton);
  const spaceBottles = (PHYS.cartonMax - s.buffers.cartons) * bpp;
  if (s.buffers.capped <= 0.25) {
    m.speedPerMin = 0;
    return waitState(m, "starve");
  }
  if (spaceBottles <= 0.25) {
    m.speedPerMin = 0;
    return waitState(m, "block");
  }
  clearWait(m);
  const bottles = Math.min(PHYS.packPerSec, s.buffers.capped, spaceBottles);
  const rejectB = bottles * 0.004;
  const goodB = bottles - rejectB;
  s.buffers.capped -= bottles;
  s.buffers.cartons += goodB / bpp;
  m.total += bottles / bpp;
  m.good += goodB / bpp;
  m.reject += rejectB / bpp;
  bumpReason(m, "Open flap", rejectB / bpp);
  m.speedPerMin = (bottles / bpp) * 60;
  m.cycleSec = bottles > 0 ? bpp / bottles : m.cycleSec;
  return "RUNNING";
}

function runPallet(s: PlantState, m: MachineLive): MachineState {
  const made = product(s);
  const bpp = Math.max(1, made.bottlesPerCarton);
  const perPallet = Math.max(1, made.cartonsPerPallet);
  if (s.buffers.cartons <= 0.05) {
    m.speedPerMin = 0;
    return waitState(m, "starve");
  }
  clearWait(m);
  const rate = Math.min(PHYS.palletPerSec / bpp, s.buffers.cartons);
  const reject = rate * 0.002;
  const good = rate - reject;
  s.buffers.cartons -= rate;
  m.total += rate;
  m.good += good;
  m.reject += reject;
  bumpReason(m, "Layer shift", reject);
  m.palletCartons += good;
  if (m.palletCartons >= perPallet) {
    const done = Math.floor(m.palletCartons / perPallet);
    m.pallets += done;
    m.palletCartons -= done * perPallet;
  }
  const perLayer = perPallet / 4;
  m.layer = perLayer > 0 ? Math.min(3, Math.floor(m.palletCartons / perLayer)) : 0;
  m.speedPerMin = rate * 60;
  m.cycleSec = rate > 0 ? 1 / rate : m.cycleSec;
  return "RUNNING";
}

function updateTelemetry(s: PlantState, m: MachineLive) {
  const t = s.elapsedSec;
  const wobble = Math.sin(t / 19 + m.id.charCodeAt(0)) * 0.6;
  const running = m.state === "RUNNING";
  if (m.id === "mx") {
    m.telemetry.temp = 61.5 + wobble * 2.2 + (running ? 0.8 : 0);
    m.telemetry.current = running ? 19.5 + wobble : 2.4;
    m.telemetry.volume = s.buffers.tank * 0.6;
    m.telemetry.rpm = running ? 42 + wobble * 2 : 0;
    m.telemetry.kw = running ? 16.4 + wobble : 1.8;
  } else if (m.id === "fl") {
    m.telemetry.flow = running ? 68 + wobble * 3 : 0;
    m.telemetry.volume = product(s).bottleMl + wobble * 0.4;
    m.telemetry.kw = running ? 7.4 : 1.2;
  } else if (m.id === "cp") {
    m.telemetry.torque = running ? 1.15 + wobble * 0.05 : 0;
    m.telemetry.kw = running ? 3.2 : 0.6;
  } else if (m.id === "pk") {
    m.telemetry.film = 28 + ((t * 0.7) % 70);
    m.telemetry.kw = running ? 6.1 : 0.9;
  } else {
    m.telemetry.kw = running ? 9.4 : 1.4;
  }
}

function stepMachine(s: PlantState, id: string, rng: Rng) {
  const cfg = s.machinesConfig.find((m) => m.id === id);
  const m = machine(s, id);
  if (!cfg) return;
  const beforeGood = m.good;
  const beforeTotal = m.total;

  if (!cfg.enabled) {
    m.speedPerMin = 0;
    apply(s, m, "OFFLINE", "disabled");
    updateTelemetry(s, m);
    addHourCounts(s, m, beforeGood, beforeTotal);
    return;
  }

  const link = s.connections.find((c) => c.machineId === id);
  const scriptedOff = id === "pl" && s.elapsedSec >= 9000 && s.elapsedSec < 9045;
  if (link && !rng && link.blipUntil === 0 && Math.random() < 0.000015) {
    link.blipUntil = s.elapsedSec + 6 + Math.floor(Math.random() * 10);
  }
  const blip = !!link && link.blipUntil > s.elapsedSec;
  if (scriptedOff || blip) {
    if (link && link.status !== "reconnecting") {
      link.errors += 1;
      link.lastError = "Response timeout. Reconnecting. Samples buffered.";
      if (!s.qualityEvents.some((q) => q.machineId === id && q.endSec == null)) {
        s.qualityEvents.push({
          id: `q${s.seq++}`,
          machineId: id,
          message: "Communication lost. Buffered locally and excluded from downtime.",
          startSec: Math.max(0, s.elapsedSec - 1),
          endSec: null,
        });
      }
    }
    if (link) {
      link.status = "reconnecting";
      link.buffered += 1;
      link.latencyMs = cfg.timeoutMs;
    }
    m.speedPerMin = 0;
    apply(s, m, "OFFLINE", "offline");
    updateTelemetry(s, m);
    addHourCounts(s, m, beforeGood, beforeTotal);
    return;
  }
  if (link) {
    if (link.status === "reconnecting") {
      const open = s.qualityEvents.find((q) => q.machineId === id && q.endSec == null);
      if (open) open.endSec = s.elapsedSec;
      link.buffered = 0;
    }
    link.status = "connected";
    link.polls += 1;
    link.latencyMs = 8 + ((s.elapsedSec * 13 + id.charCodeAt(0)) % 34);
    link.blipUntil = 0;
  }

  if (s.elapsedSec === 18200 && id === "pk" && !m.hold) {
    startHold(m, {
      state: "STOPPED",
      until: 18500,
      category: "Unassigned",
      reason: "Discharge photoeye blocked",
      manual: false,
      alarmCode: "PK-22",
    });
  }
  if (s.elapsedSec === 19000 && id === "fl") {
    s.alarms.push({
      id: `a${s.seq++}`,
      machineId: "fl",
      code: "FL-33",
      message: "Fill weight drift — nozzle 3",
      severity: "warning",
      startSec: s.elapsedSec,
      endSec: null,
      acknowledged: false,
    });
  }

  if (m.hold && !m.hold.manual && m.hold.until >= 0 && s.elapsedSec >= m.hold.until) {
    m.hold = null;
  }

  if (m.hold && (m.hold.manual || s.elapsedSec < m.hold.until)) {
    m.speedPerMin = 0;
    apply(s, m, m.hold.state, "normal");
    updateTelemetry(s, m);
    addHourCounts(s, m, beforeGood, beforeTotal);
    return;
  }

  if (breakAt(s.elapsedSec)) {
    m.speedPerMin = 0;
    clearWait(m);
    apply(s, m, "IDLE", "break");
    updateTelemetry(s, m);
    addHourCounts(s, m, beforeGood, beforeTotal);
    return;
  }

  if (s.elapsedSec <= setupLimit(id)) {
    m.speedPerMin = 0;
    apply(s, m, "SETUP", "normal");
    updateTelemetry(s, m);
    addHourCounts(s, m, beforeGood, beforeTotal);
    return;
  }

  if (s.order.status !== "running") {
    m.speedPerMin = 0;
    clearWait(m);
    apply(s, m, "IDLE", "normal");
    updateTelemetry(s, m);
    addHourCounts(s, m, beforeGood, beforeTotal);
    return;
  }

  maybeDisturb(s, m, rng);
  if (m.hold) {
    m.speedPerMin = 0;
    apply(s, m, m.hold.state, "normal");
    updateTelemetry(s, m);
    addHourCounts(s, m, beforeGood, beforeTotal);
    return;
  }

  let next: MachineState = "RUNNING";
  if (id === "mx") next = runMixer(s, m, rng);
  else if (id === "fl") next = runFiller(s, m);
  else if (id === "cp") next = runCapper(s, m);
  else if (id === "pk") next = runPacker(s, m);
  else next = runPallet(s, m);

  apply(s, m, next, "normal");
  updateTelemetry(s, m);
  addHourCounts(s, m, beforeGood, beforeTotal);
}

function addHourCounts(s: PlantState, m: MachineLive, beforeGood: number, beforeTotal: number) {
  const hour = Math.min(7, Math.floor(Math.max(0, s.elapsedSec - 1) / 3600));
  const slot = s.hours[hour]?.byMachine[m.id];
  if (!slot) return;
  slot.good += m.good - beforeGood;
  slot.total += m.total - beforeTotal;
}

function stepGateways(s: PlantState) {
  for (const link of s.connections) {
    if (link.machineId) continue;
    if (link.status === "standby") continue;
    link.polls += 1;
    link.latencyMs = 14 + (s.elapsedSec % 18);
  }
  if (s.order.status === "running" && s.elapsedSec % 15 === 0) {
    const boundary = s.line.boundary === "palletizer" ? "pl" : "pk";
    const live = s.machines.find((m) => m.id === boundary);
    const bpp = Math.max(1, product(s).bottlesPerCarton);
    if (live && live.good * bpp >= s.order.targetBottles && s.order.targetBottles > 0) {
      s.order.status = "complete";
    }
  }
}

export function step(s: PlantState, rng: Rng) {
  s.elapsedSec += 1;
  for (const id of ["mx", "fl", "cp", "pk", "pl"]) stepMachine(s, id, rng);
  stepGateways(s);
  if (s.events.length > 500) {
    const closed = s.events.filter((e) => e.endSec != null);
    if (closed.length > 80) s.events.splice(0, closed.length - 80);
  }
}

function buildArchives(rng: () => number): ShiftArchive[] {
  const shifts = ["A", "B", "C"] as const;
  const losses = [
    "Mechanical Failure",
    "Changeover",
    "Conveyor Jam",
    "Material Shortage",
    "Upstream Starvation",
    "Electrical Failure",
  ];
  const rows: ShiftArchive[] = [];
  for (let dayAgo = 1; dayAgo <= 28; dayAgo++) {
    for (const shift of shifts) {
      const plannedSec = 8 * 3600 - 40 * 60;
      const dip = shift === "C" ? 0.03 : 0;
      const availability = 0.86 + rng() * 0.1 - dip;
      const performance = 0.88 + rng() * 0.08;
      const quality = 0.978 + rng() * 0.016;
      const operatingSec = plannedSec * availability;
      const totalBottles = (performance * operatingSec) / 0.5;
      rows.push({
        dayAgo,
        shift,
        plannedSec,
        operatingSec,
        totalBottles,
        goodBottles: totalBottles * quality,
        topLoss: losses[Math.floor(rng() * losses.length)] ?? "Other",
      });
    }
  }
  return rows;
}

let cached: PlantState | null = null;

export function initialPlant(): PlantState {
  if (!cached) {
    const s = emptyPlant();
    const rng = mulberry32(0x4c1a05);
    while (s.elapsedSec < SEED_ELAPSED) step(s, rng);
    s.archives = buildArchives(mulberry32(0xa11ce));
    cached = s;
  }
  return structuredClone(cached);
}

export function invalidateInitialPlant() {
  cached = null;
}
