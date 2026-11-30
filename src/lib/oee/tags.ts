import { productOf } from "./calc";
import { int, num } from "./format";
import type { MachineLive, PlantState, TagConfig } from "./types";

export function readTag(plant: PlantState, tag: TagConfig, live: MachineLive): string {
  const product = productOf(plant);
  const cfg = plant.machinesConfig.find((m) => m.id === live.id);
  const idealSpeed = cfg && cfg.idealCycleSec > 0 ? 60 / cfg.idealCycleSec : 0;
  switch (tag.name) {
    case "Machine_Run":
      return live.state === "RUNNING" ? "true" : "false";
    case "Machine_Stop":
      return live.state === "STOPPED" || live.state === "FAULT" ? "true" : "false";
    case "Machine_Alarm":
      return plant.alarms.some((a) => a.machineId === live.id && a.endSec == null) ? "true" : "false";
    case "Machine_Mode":
      return live.state === "SETUP" ? "2" : live.state === "RUNNING" ? "1" : "0";
    case "Total_Count":
      return int(live.total);
    case "Good_Count":
      return int(live.good);
    case "Reject_Count":
      return int(live.reject);
    case "Actual_Speed":
      return num(live.speedPerMin, 1);
    case "Ideal_Speed":
      return num(idealSpeed, 1);
    case "Actual_Cycle_Time":
      return num(live.cycleSec, 2);
    case "Alarm_Code":
      return live.alarmCode ?? "0";
    case "Product_ID":
      return product.sku;
    case "Batch_ID":
      return plant.order.batchCode;
    case "Mix_Temp":
      return num(live.telemetry.temp ?? 0, 1);
    case "Mix_Weight":
      return num(live.telemetry.volume ?? 0, 0);
    case "Motor_Current":
      return num(live.telemetry.current ?? 0, 1);
    case "Recipe_ID":
      return product.sku;
    case "Infeed_Count":
      return int(live.total);
    case "Fill_Volume":
      return num(live.telemetry.volume ?? product.bottleMl, 1);
    case "Flow_Rate":
      return num(live.telemetry.flow ?? 0, 1);
    case "Cap_Count":
      return int(live.good);
    case "Cap_Missing":
      return int(live.reject);
    case "Torque":
      return num(live.telemetry.torque ?? 0, 2);
    case "Bottle_Infeed":
      return int(live.total * (product.bottlesPerCarton || 1));
    case "Film_Remaining":
      return num(live.telemetry.film ?? 0, 0);
    case "Jam":
      return live.state === "STOPPED" || live.state === "FAULT" ? "true" : "false";
    case "Carton_Infeed":
      return int(live.total);
    case "Pallet_Complete":
      return int(live.pallets);
    case "Layer_Count":
      return String(live.layer + (live.state === "RUNNING" ? 1 : 0));
    case "Robot_Fault":
      return live.state === "FAULT" ? "true" : "false";
    default:
      return "unbound";
  }
}
