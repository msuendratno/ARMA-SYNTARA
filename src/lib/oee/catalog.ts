import type {
  ConnectionLive,
  LossCategory,
  MachineConfig,
  Operator,
  Product,
  Protocol,
  TagConfig,
  WorkOrder,
} from "./types";

export const SHIFT_LEN = 8 * 3600;
export const SEED_ELAPSED = 5 * 3600 + 24 * 60;

export const BREAKS = [
  { start: 2 * 3600, end: 2 * 3600 + 10 * 60, name: "Rest" },
  { start: 4 * 3600 + 30 * 60, end: 5 * 3600, name: "Meal" },
] as const;

/** Physical rates. Independent of the configured ideal cycle used for OEE. */
export const PHYS = {
  batchSec: 240,
  fillPerSec: 1.9,
  capPerSec: 2.2,
  packPerSec: 2.3,
  palletPerSec: 2.5,
  tankHigh: 4200,
  uncapMax: 90,
  capMax: 100,
  cartonMax: 28,
};

export const PROTOCOL_LABEL: Record<Protocol, string> = {
  "modbus-tcp": "Modbus TCP",
  "modbus-rtu": "Modbus RTU",
  opcua: "OPC UA",
  mqtt: "MQTT",
  rest: "HTTP REST",
  s7: "Siemens S7",
  mc: "Mitsubishi MC",
  fins: "Omron FINS",
  "ethernet-ip": "EtherNet/IP",
};

export const STATE_LABEL: Record<string, string> = {
  RUNNING: "Running",
  IDLE: "Idle",
  STOPPED: "Stopped",
  FAULT: "Fault",
  SETUP: "Setup",
  OFFLINE: "Offline",
  STARVED: "Starved",
  BLOCKED: "Blocked",
};

export const MACHINES: MachineConfig[] = [
  {
    id: "mx",
    name: "Mixing",
    kind: "mixing",
    enabled: true,
    plcBrand: "Delta",
    plcModel: "AH500",
    ip: "192.168.10.21",
    protocol: "modbus-tcp",
    port: 502,
    pollMs: 500,
    timeoutMs: 800,
    unitId: 1,
    idealCycleSec: 240,
    unit: "batch",
  },
  {
    id: "fl",
    name: "Filling",
    kind: "filling",
    enabled: true,
    plcBrand: "Siemens",
    plcModel: "S7-1500",
    ip: "192.168.10.22",
    protocol: "opcua",
    port: 4840,
    pollMs: 250,
    timeoutMs: 1000,
    unitId: 1,
    idealCycleSec: 0.5,
    unit: "bottle",
  },
  {
    id: "cp",
    name: "Capper",
    kind: "capper",
    enabled: true,
    plcBrand: "Omron",
    plcModel: "NJ501",
    ip: "192.168.10.23",
    protocol: "fins",
    port: 9600,
    pollMs: 250,
    timeoutMs: 800,
    unitId: 0,
    idealCycleSec: 0.56,
    unit: "bottle",
  },
  {
    id: "pk",
    name: "Packing",
    kind: "packing",
    enabled: true,
    plcBrand: "Schneider",
    plcModel: "M241",
    ip: "192.168.10.24",
    protocol: "modbus-tcp",
    port: 502,
    pollMs: 500,
    timeoutMs: 800,
    unitId: 1,
    idealCycleSec: 6,
    unit: "carton",
  },
  {
    id: "pl",
    name: "Palletizing",
    kind: "palletizing",
    enabled: true,
    plcBrand: "Allen-Bradley",
    plcModel: "CompactLogix 5380",
    ip: "192.168.10.25",
    protocol: "ethernet-ip",
    port: 44818,
    pollMs: 250,
    timeoutMs: 1000,
    unitId: 1,
    idealCycleSec: 6.2,
    unit: "carton",
  },
];

export const PRODUCTS: Product[] = [
  {
    id: "aqua",
    sku: "AQUA-600",
    name: "Armaqua 600 ml",
    bottleMl: 600,
    bottlesPerCarton: 12,
    cartonsPerPallet: 40,
    bottlesPerBatch: 520,
  },
  {
    id: "spark",
    sku: "SPARK-330",
    name: "Armaspark 330 ml",
    bottleMl: 330,
    bottlesPerCarton: 24,
    cartonsPerPallet: 36,
    bottlesPerBatch: 740,
  },
];

export const ORDER: WorkOrder = {
  id: "PO-2611-014",
  productId: "aqua",
  targetBottles: 48000,
  status: "running",
  batchCode: "B1-26334",
};

export const CATEGORIES: LossCategory[] = [
  "Unassigned",
  "Mechanical Failure",
  "Electrical Failure",
  "Sensor Failure",
  "PLC Failure",
  "Communication Failure",
  "Material Shortage",
  "Operator Delay",
  "Changeover",
  "Cleaning",
  "Quality Adjustment",
  "Conveyor Jam",
  "Upstream Starvation",
  "Downstream Blocking",
  "Other",
].map((name) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  name,
  planned: false,
}));

export const OPERATORS: Operator[] = [
  { id: "op-rina", name: "Rina Putri", role: "operator", pin: "1111", title: "Line operator" },
  { id: "op-budi", name: "Budi Santoso", role: "supervisor", pin: "2222", title: "Shift supervisor" },
  { id: "op-agus", name: "Agus Wijaya", role: "maintenance", pin: "3333", title: "Maintenance" },
  { id: "op-sari", name: "Sari Indah", role: "admin", pin: "4444", title: "Plant admin" },
];

const STANDARD_TAGS: { name: string; dataType: TagConfig["dataType"]; unit: string; description: string }[] = [
  { name: "Machine_Run", dataType: "bool", unit: "", description: "Machine running" },
  { name: "Machine_Stop", dataType: "bool", unit: "", description: "Machine stopped" },
  { name: "Machine_Alarm", dataType: "bool", unit: "", description: "Machine alarm" },
  { name: "Machine_Mode", dataType: "int", unit: "", description: "Auto / manual / setup" },
  { name: "Total_Count", dataType: "int", unit: "", description: "Total production" },
  { name: "Good_Count", dataType: "int", unit: "", description: "Good production" },
  { name: "Reject_Count", dataType: "int", unit: "", description: "Rejected production" },
  { name: "Actual_Speed", dataType: "float", unit: "u/min", description: "Actual machine speed" },
  { name: "Ideal_Speed", dataType: "float", unit: "u/min", description: "Ideal machine speed" },
  { name: "Actual_Cycle_Time", dataType: "float", unit: "s", description: "Actual cycle time" },
  { name: "Alarm_Code", dataType: "string", unit: "", description: "Alarm identifier" },
  { name: "Product_ID", dataType: "string", unit: "", description: "Product identifier" },
  { name: "Batch_ID", dataType: "string", unit: "", description: "Batch identifier" },
];

const EXTRA_TAGS: Record<string, { name: string; dataType: TagConfig["dataType"]; unit: string; description: string; alarmHi?: number; alarmLo?: number }[]> = {
  mx: [
    { name: "Mix_Temp", dataType: "float", unit: "°C", description: "Product temperature", alarmHi: 70, alarmLo: 45 },
    { name: "Mix_Weight", dataType: "float", unit: "L", description: "Tank volume" },
    { name: "Motor_Current", dataType: "float", unit: "A", description: "Agitator current", alarmHi: 28 },
    { name: "Recipe_ID", dataType: "string", unit: "", description: "Active recipe" },
  ],
  fl: [
    { name: "Infeed_Count", dataType: "int", unit: "bottle", description: "Bottle infeed" },
    { name: "Fill_Volume", dataType: "float", unit: "ml", description: "Filling volume" },
    { name: "Flow_Rate", dataType: "float", unit: "L/min", description: "Product flow" },
  ],
  cp: [
    { name: "Cap_Count", dataType: "int", unit: "cap", description: "Caps applied" },
    { name: "Cap_Missing", dataType: "int", unit: "cap", description: "Cap missing" },
    { name: "Torque", dataType: "float", unit: "Nm", description: "Chuck torque", alarmHi: 1.8, alarmLo: 0.6 },
  ],
  pk: [
    { name: "Bottle_Infeed", dataType: "int", unit: "bottle", description: "Product infeed" },
    { name: "Film_Remaining", dataType: "float", unit: "%", description: "Film status", alarmLo: 15 },
    { name: "Jam", dataType: "bool", unit: "", description: "Jam detection" },
  ],
  pl: [
    { name: "Carton_Infeed", dataType: "int", unit: "carton", description: "Carton infeed" },
    { name: "Pallet_Complete", dataType: "int", unit: "pallet", description: "Pallets completed" },
    { name: "Layer_Count", dataType: "int", unit: "layer", description: "Current layer" },
    { name: "Robot_Fault", dataType: "bool", unit: "", description: "Robot fault" },
  ],
};

function addressFor(machine: MachineConfig, index: number, dataType: TagConfig["dataType"]): string {
  if (machine.protocol === "opcua") return `ns=2;s=Line.${machine.name}.${index}`;
  if (machine.protocol === "fins") return dataType === "bool" ? `W${index}.00` : `D${100 + index}`;
  if (machine.protocol === "ethernet-ip") return `Program:Main.Tag[${index}]`;
  if (dataType === "bool") return String(index).padStart(5, "0");
  return String(40000 + index);
}

export function buildTags(): TagConfig[] {
  const tags: TagConfig[] = [];
  for (const machine of MACHINES) {
    const rows = [...STANDARD_TAGS, ...(EXTRA_TAGS[machine.id] ?? [])];
    rows.forEach((row, index) => {
      tags.push({
        id: `${machine.id}-${row.name}`,
        machineId: machine.id,
        name: row.name,
        address: addressFor(machine, index + 1, row.dataType),
        dataType: row.dataType,
        scale: row.dataType === "float" ? 1 : 1,
        offset: 0,
        unit: row.unit,
        pollMs: machine.pollMs,
        description: row.description,
        alarmHi: "alarmHi" in row ? (row.alarmHi ?? null) : null,
        alarmLo: "alarmLo" in row ? (row.alarmLo ?? null) : null,
      });
    });
  }
  return tags;
}

export function buildConnections(): ConnectionLive[] {
  const machineLinks: ConnectionLive[] = MACHINES.map((m) => ({
    id: `link-${m.id}`,
    machineId: m.id,
    name: `${m.name} PLC`,
    protocol: m.protocol,
    endpoint: `${m.ip}:${m.port}`,
    status: "connected",
    latencyMs: 16,
    polls: 0,
    errors: 0,
    buffered: 0,
    lastError: "",
    blipUntil: 0,
  }));
  return [
    ...machineLinks,
    {
      id: "link-energy",
      machineId: null,
      name: "Energy gateway",
      protocol: "mqtt",
      endpoint: "192.168.10.40:1883",
      status: "connected",
      latencyMs: 22,
      polls: 0,
      errors: 0,
      buffered: 0,
      lastError: "",
      blipUntil: 0,
    },
    {
      id: "link-scan",
      machineId: null,
      name: "Barcode gateway",
      protocol: "rest",
      endpoint: "192.168.10.41:8088",
      status: "connected",
      latencyMs: 30,
      polls: 0,
      errors: 0,
      buffered: 0,
      lastError: "",
      blipUntil: 0,
    },
    {
      id: "link-rtu",
      machineId: null,
      name: "Spare Modbus RTU",
      protocol: "modbus-rtu",
      endpoint: "COM3 · 9600 8E1",
      status: "standby",
      latencyMs: 0,
      polls: 0,
      errors: 0,
      buffered: 0,
      lastError: "",
      blipUntil: 0,
    },
    {
      id: "link-s7",
      machineId: null,
      name: "S7 driver",
      protocol: "s7",
      endpoint: "Not bound",
      status: "standby",
      latencyMs: 0,
      polls: 0,
      errors: 0,
      buffered: 0,
      lastError: "",
      blipUntil: 0,
    },
    {
      id: "link-mc",
      machineId: null,
      name: "MC protocol driver",
      protocol: "mc",
      endpoint: "Not bound",
      status: "standby",
      latencyMs: 0,
      polls: 0,
      errors: 0,
      buffered: 0,
      lastError: "",
      blipUntil: 0,
    },
  ];
}
