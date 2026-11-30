export type MachineState =
  | "RUNNING"
  | "IDLE"
  | "STOPPED"
  | "FAULT"
  | "SETUP"
  | "OFFLINE"
  | "STARVED"
  | "BLOCKED";

export type MachineKind = "mixing" | "filling" | "capper" | "packing" | "palletizing";

export type Protocol =
  | "modbus-tcp"
  | "modbus-rtu"
  | "opcua"
  | "mqtt"
  | "rest"
  | "s7"
  | "mc"
  | "fins"
  | "ethernet-ip";

export type Role = "operator" | "supervisor" | "maintenance" | "admin";

export type DataType = "bool" | "int" | "float" | "string";

export interface MachineConfig {
  id: string;
  name: string;
  kind: MachineKind;
  enabled: boolean;
  plcBrand: string;
  plcModel: string;
  ip: string;
  protocol: Protocol;
  port: number;
  pollMs: number;
  timeoutMs: number;
  unitId: number;
  /** Seconds per native count. OEE only — does not change the physical model. */
  idealCycleSec: number;
  unit: string;
}

export interface TagConfig {
  id: string;
  machineId: string;
  name: string;
  address: string;
  dataType: DataType;
  scale: number;
  offset: number;
  unit: string;
  pollMs: number;
  description: string;
  alarmHi: number | null;
  alarmLo: number | null;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  bottleMl: number;
  bottlesPerCarton: number;
  cartonsPerPallet: number;
  bottlesPerBatch: number;
}

export type OrderStatus = "planned" | "running" | "held" | "complete";

export interface WorkOrder {
  id: string;
  productId: string;
  targetBottles: number;
  status: OrderStatus;
  batchCode: string;
}

export interface LineConfig {
  plant: string;
  lineName: string;
  lineCode: string;
  boundary: "palletizer" | "packer";
  idealBottlesPerHour: number;
  referenceUnit: string;
}

export interface LossCategory {
  id: string;
  name: string;
  /** When true, time in this category is removed from loading time instead of hurting availability. */
  planned: boolean;
}

export interface Operator {
  id: string;
  name: string;
  role: Role;
  pin: string;
  title: string;
}

export interface Hold {
  state: "FAULT" | "STOPPED" | "SETUP";
  /** Absolute elapsed second. -1 = held until an operator releases it. */
  until: number;
  category: string;
  reason: string;
  manual: boolean;
  alarmCode: string;
}

export interface MachineLive {
  id: string;
  state: MachineState;
  stateSince: number;
  total: number;
  good: number;
  reject: number;
  speedPerMin: number;
  cycleSec: number;
  runSec: number;
  lossSec: number;
  starvedSec: number;
  blockedSec: number;
  idleSec: number;
  offlineSec: number;
  breakSec: number;
  disabledSec: number;
  batchProgress: number;
  pallets: number;
  palletCartons: number;
  layer: number;
  starveTimer: number;
  blockTimer: number;
  hold: Hold | null;
  openLossId: string | null;
  openPerfId: string | null;
  activeAlarmId: string | null;
  alarmCode: string | null;
  telemetry: Record<string, number>;
  rejectReasons: Record<string, number>;
}

export interface DowntimeEvent {
  id: string;
  machineId: string;
  category: string;
  reason: string;
  state: MachineState;
  startSec: number;
  endSec: number | null;
  availabilityLoss: boolean;
  comment: string;
}

export interface AlarmEvent {
  id: string;
  machineId: string;
  code: string;
  message: string;
  severity: "warning" | "critical";
  startSec: number;
  endSec: number | null;
  acknowledged: boolean;
}

export interface DataQualityEvent {
  id: string;
  machineId: string;
  message: string;
  startSec: number;
  endSec: number | null;
}

export type LinkStatus = "connected" | "reconnecting" | "offline" | "standby";

export interface ConnectionLive {
  id: string;
  machineId: string | null;
  name: string;
  protocol: Protocol;
  endpoint: string;
  status: LinkStatus;
  latencyMs: number;
  polls: number;
  errors: number;
  buffered: number;
  lastError: string;
  blipUntil: number;
}

export interface HourSlot {
  good: number;
  total: number;
  planned: number;
  operating: number;
}

export interface HourPoint {
  hour: number;
  byMachine: Record<string, HourSlot>;
}

export interface ShiftArchive {
  dayAgo: number;
  shift: "A" | "B" | "C";
  plannedSec: number;
  operatingSec: number;
  totalBottles: number;
  goodBottles: number;
  topLoss: string;
}

export interface PlantState {
  version: 1;
  elapsedSec: number;
  seq: number;
  line: LineConfig;
  machinesConfig: MachineConfig[];
  tags: TagConfig[];
  products: Product[];
  order: WorkOrder;
  categories: LossCategory[];
  operators: Operator[];
  sessionOperatorId: string;
  locked: boolean;
  machines: MachineLive[];
  buffers: { tank: number; uncapped: number; capped: number; cartons: number };
  events: DowntimeEvent[];
  alarms: AlarmEvent[];
  qualityEvents: DataQualityEvent[];
  connections: ConnectionLive[];
  hours: HourPoint[];
  archives: ShiftArchive[];
}
