import type { LossCategory, MachineLive, PlantState, ShiftArchive } from "./types";
import { shiftLetter } from "./format";

export interface OeeResult {
  plannedSec: number;
  operatingSec: number;
  availability: number | null;
  performance: number | null;
  quality: number | null;
  oee: number | null;
  performanceWarning: boolean;
  valuedSec: number;
}

export function calcOee(input: {
  plannedSec: number;
  lossSec: number;
  total: number;
  good: number;
  idealCycleSec: number;
}): OeeResult {
  const planned = Math.max(0, input.plannedSec);
  const loss = Math.min(planned, Math.max(0, input.lossSec));
  const operating = planned - loss;
  const availability = planned > 0 ? operating / planned : null;
  let performance: number | null = null;
  let performanceWarning = false;
  if (operating > 0 && input.idealCycleSec > 0 && input.total >= 0) {
    performance = (input.idealCycleSec * input.total) / operating;
    if (performance > 1) performanceWarning = true;
  }
  const safeQuality = input.total > 0 ? input.good / input.total : null;
  const oee =
    availability != null && performance != null && safeQuality != null
      ? availability * performance * safeQuality
      : null;
  return {
    plannedSec: planned,
    operatingSec: operating,
    availability,
    performance,
    quality: safeQuality,
    oee,
    performanceWarning,
    valuedSec: Math.max(0, input.good) * Math.max(0, input.idealCycleSec),
  };
}

export function eventDuration(start: number, end: number | null, now: number): number {
  return Math.max(0, (end ?? now) - start);
}

export function isPlanned(categories: LossCategory[], name: string): boolean {
  return categories.find((c) => c.name === name)?.planned ?? false;
}

export function splitLoss(
  plant: PlantState,
  machineId: string,
): { availLoss: number; plannedExclusion: number } {
  let availLoss = 0;
  let plannedExclusion = 0;
  for (const event of plant.events) {
    if (event.machineId !== machineId || !event.availabilityLoss) continue;
    const dur = eventDuration(event.startSec, event.endSec, plant.elapsedSec);
    if (isPlanned(plant.categories, event.category)) plannedExclusion += dur;
    else availLoss += dur;
  }
  return { availLoss, plannedExclusion };
}

export function machineTime(m: MachineLive, availLoss: number) {
  const plannedSec = m.runSec + m.starvedSec + m.blockedSec + m.idleSec + availLoss;
  return { plannedSec, availLoss };
}

export function machineOee(plant: PlantState, machineId: string): OeeResult | null {
  const cfg = plant.machinesConfig.find((m) => m.id === machineId);
  const live = plant.machines.find((m) => m.id === machineId);
  if (!cfg || !live || !cfg.enabled) return null;
  const { availLoss } = splitLoss(plant, machineId);
  const { plannedSec } = machineTime(live, availLoss);
  return calcOee({
    plannedSec,
    lossSec: availLoss,
    total: live.total,
    good: live.good,
    idealCycleSec: cfg.idealCycleSec,
  });
}

export function productOf(plant: PlantState) {
  return plant.products.find((p) => p.id === plant.order.productId) ?? plant.products[0];
}

export function boundaryId(plant: PlantState): string | null {
  const prefer = plant.line.boundary === "palletizer" ? ["pl", "pk"] : ["pk", "pl"];
  for (const id of prefer) {
    const cfg = plant.machinesConfig.find((m) => m.id === id);
    if (cfg?.enabled) return id;
  }
  return null;
}

export function bottleFactor(plant: PlantState, machineId: string): number {
  const product = productOf(plant);
  if (machineId === "pk" || machineId === "pl") return product.bottlesPerCarton || 1;
  if (machineId === "mx") return product.bottlesPerBatch || 1;
  return 1;
}

export function lineIdealCycle(plant: PlantState): number {
  const rate = plant.line.idealBottlesPerHour;
  if (rate <= 0) return 0;
  return 3600 / rate;
}

export interface LineSnapshot {
  boundaryId: string | null;
  boundaryName: string;
  totalBottles: number;
  goodBottles: number;
  fillerBottles: number;
  lineYield: number | null;
  oee: OeeResult;
  constraint: string;
}

export function lineSnapshot(plant: PlantState): LineSnapshot {
  const id = boundaryId(plant);
  const cfg = plant.machinesConfig.find((m) => m.id === id);
  const live = plant.machines.find((m) => m.id === id);
  const factor = id ? bottleFactor(plant, id) : 1;
  const filler = plant.machines.find((m) => m.id === "fl");
  if (!id || !cfg || !live) {
    return {
      boundaryId: null,
      boundaryName: "—",
      totalBottles: 0,
      goodBottles: 0,
      fillerBottles: filler?.total ?? 0,
      lineYield: null,
      oee: calcOee({ plannedSec: 0, lossSec: 0, total: 0, good: 0, idealCycleSec: lineIdealCycle(plant) }),
      constraint: "No line boundary is enabled.",
    };
  }
  const { availLoss } = splitLoss(plant, id);
  const { plannedSec } = machineTime(live, availLoss);
  const oee = calcOee({
    plannedSec,
    lossSec: availLoss,
    total: live.total * factor,
    good: live.good * factor,
    idealCycleSec: lineIdealCycle(plant),
  });
  return {
    boundaryId: id,
    boundaryName: cfg.name,
    totalBottles: live.total * factor,
    goodBottles: live.good * factor,
    fillerBottles: filler?.total ?? 0,
    lineYield: filler && filler.total > 0 ? (live.good * factor) / filler.total : null,
    oee,
    constraint: constraintText(plant),
  };
}

export function constraintText(plant: PlantState): string {
  const ranked = plant.machines
    .map((m) => ({
      m,
      cfg: plant.machinesConfig.find((c) => c.id === m.id),
    }))
    .filter((x) => x.cfg?.enabled);
  const starved = [...ranked].sort((a, b) => b.m.starvedSec - a.m.starvedSec)[0];
  const blocked = [...ranked].sort((a, b) => b.m.blockedSec - a.m.blockedSec)[0];
  if (starved && starved.m.starvedSec > 120 && starved.m.starvedSec >= (blocked?.m.blockedSec ?? 0)) {
    return `${starved.cfg?.name} has the most starvation. That is an upstream supply loss, not a fault of this machine, and it reduces line performance rather than availability.`;
  }
  if (blocked && blocked.m.blockedSec > 120) {
    return `${blocked.cfg?.name} is often blocked. Downstream cannot take product, so the loss sits in performance and is kept out of a simple average of machine scores.`;
  }
  return "No single machine is dominating starvation or blocking. Line OEE follows the boundary count, not an average of machine scores.";
}

export interface Bridge {
  planned: number;
  availability: number;
  starved: number;
  blocked: number;
  idle: number;
  speed: number;
  quality: number;
  valued: number;
  breaks: number;
  comms: number;
  plannedDowntime: number;
}

export function machineBridge(plant: PlantState, machineId: string): Bridge | null {
  const cfg = plant.machinesConfig.find((m) => m.id === machineId);
  const live = plant.machines.find((m) => m.id === machineId);
  if (!cfg || !live) return null;
  const { availLoss, plannedExclusion } = splitLoss(plant, machineId);
  const speed = live.runSec - live.total * cfg.idealCycleSec;
  const quality = Math.max(0, live.total - live.good) * cfg.idealCycleSec;
  const valued = live.good * cfg.idealCycleSec;
  const planned = live.runSec + live.starvedSec + live.blockedSec + live.idleSec + availLoss;
  return {
    planned,
    availability: availLoss,
    starved: live.starvedSec,
    blocked: live.blockedSec,
    idle: live.idleSec,
    speed,
    quality,
    valued,
    breaks: live.breakSec,
    comms: live.offlineSec,
    plannedDowntime: plannedExclusion,
  };
}

export function lineBridge(plant: PlantState): Bridge | null {
  const id = boundaryId(plant);
  if (!id) return null;
  const base = machineBridge(plant, id);
  const live = plant.machines.find((m) => m.id === id);
  if (!base || !live) return null;
  const factor = bottleFactor(plant, id);
  const ideal = lineIdealCycle(plant);
  const total = live.total * factor;
  const good = live.good * factor;
  const speed = live.runSec - total * ideal;
  const quality = Math.max(0, total - good) * ideal;
  const valued = good * ideal;
  return { ...base, speed, quality, valued };
}

export function rollup(rows: ShiftArchive[], idealCycle: number): OeeResult {
  const plannedSec = rows.reduce((s, r) => s + r.plannedSec, 0);
  const operatingSec = rows.reduce((s, r) => s + r.operatingSec, 0);
  const total = rows.reduce((s, r) => s + r.totalBottles, 0);
  const good = rows.reduce((s, r) => s + r.goodBottles, 0);
  return calcOee({
    plannedSec,
    lossSec: Math.max(0, plannedSec - operatingSec),
    total,
    good,
    idealCycleSec: idealCycle,
  });
}

export function currentAsArchive(plant: PlantState): ShiftArchive {
  const line = lineSnapshot(plant);
  return {
    dayAgo: 0,
    shift: shiftLetter(plant.elapsedSec),
    plannedSec: line.oee.plannedSec,
    operatingSec: line.oee.operatingSec,
    totalBottles: line.totalBottles,
    goodBottles: line.goodBottles,
    topLoss: "Live shift",
  };
}

export function performanceWarnings(plant: PlantState): { id: string; name: string; performance: number }[] {
  const out: { id: string; name: string; performance: number }[] = [];
  for (const cfg of plant.machinesConfig) {
    const result = machineOee(plant, cfg.id);
    if (result?.performanceWarning && result.performance != null) {
      out.push({ id: cfg.id, name: cfg.name, performance: result.performance });
    }
  }
  const line = lineSnapshot(plant);
  if (line.oee.performanceWarning && line.oee.performance != null) {
    out.push({ id: "line", name: "Line", performance: line.oee.performance });
  }
  return out;
}

export function pareto(plant: PlantState): { category: string; sec: number; planned: boolean }[] {
  const map = new Map<string, number>();
  for (const event of plant.events) {
    if (!event.availabilityLoss) continue;
    const dur = eventDuration(event.startSec, event.endSec, plant.elapsedSec);
    map.set(event.category, (map.get(event.category) ?? 0) + dur);
  }
  return [...map.entries()]
    .map(([category, sec]) => ({ category, sec, planned: isPlanned(plant.categories, category) }))
    .sort((a, b) => b.sec - a.sec);
}
