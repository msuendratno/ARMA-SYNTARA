import { create } from "zustand";
import type { LineConfig, LossCategory, MachineConfig, OrderStatus, PlantState, Product, Role, TagConfig } from "./types";
import { initialPlant, step } from "./simulate";

const KEY = "arma-lineos-v1";

interface Store {
  plant: PlantState;
  hydrated: boolean;
  tick: () => void;
  hydrate: () => void;
  acknowledge: (id: string) => void;
  classify: (id: string, category: string, comment: string) => void;
  declareStop: (machineId: string, category: string, reason: string) => void;
  releaseStop: (machineId: string) => void;
  updateMachine: (id: string, patch: Partial<MachineConfig>) => void;
  updateLine: (patch: Partial<LineConfig>) => void;
  addTag: (tag: TagConfig) => void;
  updateTag: (id: string, patch: Partial<TagConfig>) => void;
  removeTag: (id: string) => void;
  addCategory: (name: string) => void;
  setCategoryPlanned: (id: string, planned: boolean) => void;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  updateOrder: (patch: Partial<{ targetBottles: number; status: OrderStatus; productId: string; batchCode: string }>) => void;
  setSession: (operatorId: string) => void;
  lock: () => void;
  unlock: (pin: string) => boolean;
  resetPlant: () => void;
}

function save(plant: PlantState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(plant));
  } catch {
    /* station storage full — keep running in memory */
  }
}

function load(): PlantState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const plant = JSON.parse(raw) as PlantState;
    if (plant.version !== 1 || plant.machines?.length !== 5) return null;
    if (!plant.line || !plant.order || !plant.hours || !plant.machinesConfig) return null;
    return plant;
  } catch {
    return null;
  }
}

function edit(set: (partial: Partial<Store>) => void, recipe: (plant: PlantState) => void, advance = false) {
  set({
    plant: (() => {
      const current = usePlant.getState().plant;
      const plant = structuredClone(current);
      recipe(plant);
      if (advance) step(plant, null);
      save(plant);
      return plant;
    })(),
  });
}

export const usePlant = create<Store>((set, get) => ({
  plant: initialPlant(),
  hydrated: false,
  tick: () => {
    const plant = structuredClone(get().plant);
    step(plant, null);
    if (get().hydrated && plant.elapsedSec % 10 === 0) save(plant);
    set({ plant });
  },
  hydrate: () => {
    if (get().hydrated) return;
    const saved = load();
    set(saved ? { plant: saved, hydrated: true } : { hydrated: true });
  },
  acknowledge: (id) =>
    edit(set, (plant) => {
      const alarm = plant.alarms.find((a) => a.id === id);
      if (alarm) alarm.acknowledged = true;
    }),
  classify: (id, category, comment) =>
    edit(set, (plant) => {
      const event = plant.events.find((e) => e.id === id);
      if (!event) return;
      event.category = category;
      event.comment = comment;
    }),
  declareStop: (machineId, category, reason) =>
    edit(
      set,
      (plant) => {
        const live = plant.machines.find((m) => m.id === machineId);
        if (!live) return;
        live.hold = {
          state: "STOPPED",
          until: -1,
          category,
          reason: reason || "Operator declared stop",
          manual: true,
          alarmCode: "OP-01",
        };
      },
      true,
    ),
  releaseStop: (machineId) =>
    edit(
      set,
      (plant) => {
        const live = plant.machines.find((m) => m.id === machineId);
        if (!live) return;
        live.hold = null;
      },
      true,
    ),
  updateMachine: (id, patch) =>
    edit(set, (plant) => {
      const cfg = plant.machinesConfig.find((m) => m.id === id);
      if (!cfg) return;
      Object.assign(cfg, patch);
      const link = plant.connections.find((c) => c.machineId === id);
      if (link) {
        link.endpoint = `${cfg.ip}:${cfg.port}`;
        link.protocol = cfg.protocol;
      }
    }),
  updateLine: (patch) =>
    edit(set, (plant) => {
      plant.line = { ...plant.line, ...patch };
    }),
  addTag: (tag) =>
    edit(set, (plant) => {
      plant.tags.push({ ...tag, id: tag.id.startsWith("custom-") ? `custom-${plant.seq++}` : tag.id });
    }),
  updateTag: (id, patch) =>
    edit(set, (plant) => {
      const tag = plant.tags.find((t) => t.id === id);
      if (tag) Object.assign(tag, patch);
    }),
  removeTag: (id) =>
    edit(set, (plant) => {
      const tag = plant.tags.find((t) => t.id === id);
      if (!tag || !tag.id.startsWith("custom-")) return;
      plant.tags = plant.tags.filter((t) => t.id !== id);
    }),
  addCategory: (name) =>
    edit(set, (plant) => {
      const trimmed = name.trim();
      if (!trimmed || plant.categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return;
      const category: LossCategory = {
        id: `cat-${plant.seq++}`,
        name: trimmed,
        planned: false,
      };
      plant.categories.push(category);
    }),
  setCategoryPlanned: (id, planned) =>
    edit(set, (plant) => {
      const category = plant.categories.find((c) => c.id === id);
      if (category) category.planned = planned;
    }),
  updateProduct: (id, patch) =>
    edit(set, (plant) => {
      const product = plant.products.find((p) => p.id === id);
      if (product) Object.assign(product, patch);
    }),
  updateOrder: (patch) =>
    edit(set, (plant) => {
      plant.order = { ...plant.order, ...patch };
    }),
  setSession: (operatorId) =>
    edit(set, (plant) => {
      if (plant.operators.some((o) => o.id === operatorId)) plant.sessionOperatorId = operatorId;
    }),
  lock: () =>
    edit(set, (plant) => {
      plant.locked = true;
    }),
  unlock: (pin) => {
    const op = get().plant.operators.find((o) => o.pin === pin.trim());
    if (!op) return false;
    edit(set, (plant) => {
      plant.locked = false;
      plant.sessionOperatorId = op.id;
    });
    return true;
  },
  resetPlant: () => {
    const plant = initialPlant();
    if (typeof window !== "undefined") localStorage.removeItem(KEY);
    set({ plant, hydrated: true });
  },
}));

export function useOperator() {
  const plant = usePlant((s) => s.plant);
  return plant.operators.find((o) => o.id === plant.sessionOperatorId) ?? plant.operators[0];
}

export function canConfigure(role: Role | undefined): boolean {
  return role === "admin" || role === "maintenance";
}

export function canSupervise(role: Role | undefined): boolean {
  return role === "admin" || role === "supervisor" || role === "maintenance";
}
