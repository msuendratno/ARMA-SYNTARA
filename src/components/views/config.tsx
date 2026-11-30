import { useState } from "react";
import { Button, Field, PageHead, Panel, Select, TextInput } from "@/components/ui";
import { PROTOCOL_LABEL } from "@/lib/oee/catalog";
import { canConfigure, useOperator, usePlant } from "@/lib/oee/store";
import { cn } from "@/lib/utils";
import type { DataType, Protocol } from "@/lib/oee/types";

const TABS = ["Line", "Machines", "Tags", "Access", "Deploy"] as const;

export function ConfigView() {
  const plant = usePlant((s) => s.plant);
  const updateLine = usePlant((s) => s.updateLine);
  const updateMachine = usePlant((s) => s.updateMachine);
  const addTag = usePlant((s) => s.addTag);
  const removeTag = usePlant((s) => s.removeTag);
  const resetPlant = usePlant((s) => s.resetPlant);
  const setSession = usePlant((s) => s.setSession);
  const operator = useOperator();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Line");
  const [machineId, setMachineId] = useState(plant.machinesConfig[0]?.id ?? "fl");
  const [tagMachine, setTagMachine] = useState(machineId);
  const [tagName, setTagName] = useState("Custom_Tag");
  const [tagAddress, setTagAddress] = useState("D200");
  const [tagType, setTagType] = useState<DataType>("float");
  const [tagUnit, setTagUnit] = useState("");
  const allowed = canConfigure(operator.role);
  const machine = plant.machinesConfig.find((m) => m.id === machineId) ?? plant.machinesConfig[0];

  return (
    <div className="space-y-5">
      <PageHead
        kicker="Engineering"
        title="Configuration"
        lede="Machine, tag, and line settings used by the OEE engine. Ideal cycle changes the calculation only — it does not speed up the machine."
      />
      {!allowed ? (
        <p className="text-sm text-copper">Signed in as {operator.role}. Switch to Agus (maintenance) or Sari (admin) to edit channels and cycle times.</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            className={cn("h-11 rounded-md border px-3 text-sm", tab === item ? "border-primary bg-primary text-primary-ink" : "border-border text-muted")}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === "Line" ? (
        <Panel title="Line boundary">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Boundary">
              <Select
                value={plant.line.boundary}
                disabled={!allowed}
                onChange={(e) => updateLine({ boundary: e.target.value as "palletizer" | "packer" })}
              >
                <option value="palletizer">Palletizer — finished pallets</option>
                <option value="packer">Packer — cartons</option>
              </Select>
            </Field>
            <Field label="Ideal bottles per hour">
              <TextInput
                key={plant.line.idealBottlesPerHour}
                defaultValue={plant.line.idealBottlesPerHour}
                disabled={!allowed}
                inputMode="numeric"
                onBlur={(e) => {
                  const value = Number(e.target.value);
                  if (value > 0) updateLine({ idealBottlesPerHour: value });
                }}
              />
            </Field>
            <Field label="Reference unit">
              <TextInput
                key={plant.line.referenceUnit}
                defaultValue={plant.line.referenceUnit}
                disabled={!allowed}
                onBlur={(e) => updateLine({ referenceUnit: e.target.value || "bottle" })}
              />
            </Field>
            <Field label="Line code">
              <TextInput value={plant.line.lineCode} disabled />
            </Field>
          </div>
          <p className="mt-3 text-xs text-muted">
            If you set the ideal rate below what the line is actually making, performance will exceed 100% and a warning will stay on the board.
          </p>
        </Panel>
      ) : null}

      {tab === "Machines" && machine ? (
        <Panel title="Machine channel">
          <Field label="Machine">
            <Select value={machine.id} onChange={(e) => setMachineId(e.target.value)}>
              {plant.machinesConfig.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </Select>
          </Field>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <TextInput
                key={`${machine.id}-name-${machine.name}`}
                defaultValue={machine.name}
                disabled={!allowed}
                onBlur={(e) => updateMachine(machine.id, { name: e.target.value || machine.name })}
              />
            </Field>
            <Field label="Enabled">
              <Select
                value={machine.enabled ? "yes" : "no"}
                disabled={!allowed}
                onChange={(e) => updateMachine(machine.id, { enabled: e.target.value === "yes" })}
              >
                <option value="yes">Enabled</option>
                <option value="no">Disabled</option>
              </Select>
            </Field>
            <Field label="PLC brand">
              <TextInput value={machine.plcBrand} disabled />
            </Field>
            <Field label="Model">
              <TextInput value={machine.plcModel} disabled />
            </Field>
            <Field label="Protocol">
              <Select
                value={machine.protocol}
                disabled={!allowed}
                onChange={(e) => updateMachine(machine.id, { protocol: e.target.value as Protocol })}
              >
                {Object.entries(PROTOCOL_LABEL).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </Select>
            </Field>
            <Field label="IP address">
              <TextInput
                key={`${machine.id}-ip`}
                defaultValue={machine.ip}
                disabled={!allowed}
                onBlur={(e) => updateMachine(machine.id, { ip: e.target.value || machine.ip })}
              />
            </Field>
            <NumField label="Port" value={machine.port} disabled={!allowed} onCommit={(port) => updateMachine(machine.id, { port })} />
            <NumField label="Poll ms" value={machine.pollMs} disabled={!allowed} onCommit={(pollMs) => updateMachine(machine.id, { pollMs })} />
            <NumField label="Timeout ms" value={machine.timeoutMs} disabled={!allowed} onCommit={(timeoutMs) => updateMachine(machine.id, { timeoutMs })} />
            <NumField
              label={`Ideal cycle (s / ${machine.unit})`}
              value={machine.idealCycleSec}
              step="0.01"
              disabled={!allowed}
              onCommit={(idealCycleSec) => updateMachine(machine.id, { idealCycleSec })}
            />
          </div>
        </Panel>
      ) : null}

      {tab === "Tags" ? (
        <Panel title="Tag map">
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-left text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-2 font-medium">Machine</th>
                  <th className="py-2 font-medium">Tag</th>
                  <th className="py-2 font-medium">Address</th>
                  <th className="py-2 font-medium">Type</th>
                  <th className="py-2 font-medium">Access</th>
                  <th className="py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {plant.tags.map((tag) => {
                  const owner = plant.machinesConfig.find((m) => m.id === tag.machineId);
                  return (
                    <tr key={tag.id} className="border-t border-border">
                      <td className="py-2">{owner?.name}</td>
                      <td className="py-2 font-mono text-xs">{tag.name}</td>
                      <td className="py-2 font-mono text-xs">{tag.address}</td>
                      <td className="py-2">{tag.dataType}</td>
                      <td className="py-2 text-muted">Read</td>
                      <td className="py-2 text-right">
                        {tag.id.startsWith("custom-") && allowed ? (
                          <button type="button" className="text-xs text-danger" onClick={() => removeTag(tag.id)}>Remove</button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {allowed ? (
            <form
              className="mt-4 grid gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                addTag({
                  id: `custom-${plant.seq}-${tagName}`,
                  machineId: tagMachine,
                  name: tagName || "Custom_Tag",
                  address: tagAddress || "D200",
                  dataType: tagType,
                  scale: 1,
                  offset: 0,
                  unit: tagUnit,
                  pollMs: 500,
                  description: "Custom supervisory tag",
                  alarmHi: null,
                  alarmLo: null,
                });
              }}
            >
              <Field label="Machine">
                <Select value={tagMachine} onChange={(e) => setTagMachine(e.target.value)}>
                  {plant.machinesConfig.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Name">
                <TextInput value={tagName} onChange={(e) => setTagName(e.target.value)} />
              </Field>
              <Field label="Address">
                <TextInput value={tagAddress} onChange={(e) => setTagAddress(e.target.value)} />
              </Field>
              <Field label="Type">
                <Select value={tagType} onChange={(e) => setTagType(e.target.value as DataType)}>
                  <option value="bool">bool</option>
                  <option value="int">int</option>
                  <option value="float">float</option>
                  <option value="string">string</option>
                </Select>
              </Field>
              <Field label="Unit">
                <TextInput value={tagUnit} onChange={(e) => setTagUnit(e.target.value)} />
              </Field>
              <div className="flex items-end">
                <Button type="submit" variant="ghost">Add read-only tag</Button>
              </div>
            </form>
          ) : null}
        </Panel>
      ) : null}

      {tab === "Access" ? (
        <Panel title="Station roles">
          <ul className="grid gap-2 sm:grid-cols-2">
            {plant.operators.map((op) => (
              <li key={op.id}>
                <button
                  type="button"
                  className={cn(
                    "h-auto w-full rounded-md border px-3 py-3 text-left",
                    op.id === operator.id ? "border-primary bg-primary text-primary-ink" : "border-border",
                  )}
                  onClick={() => setSession(op.id)}
                >
                  <span className="block font-medium">{op.name}</span>
                  <span className="block text-sm capitalize">{op.title} · {op.role}</span>
                  <span className="mt-1 block font-mono text-xs">Code {op.pin}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Codes are local to this station. Lock the screen from the header when you leave the console.</p>
          {operator.role === "admin" ? (
            <Button className="mt-4" variant="danger" onClick={() => resetPlant()}>
              Reset shift simulation
            </Button>
          ) : null}
        </Panel>
      ) : null}

      {tab === "Deploy" ? (
        <Panel title="Plant server">
          <div className="space-y-3 text-sm text-muted">
            <p>
              LineOS is the supervisory layer. It does not replace PLC sequencing, safety, or interlocks. Drivers poll; they do not take control. This console is running the built-in line simulator so the OEE model, downtime coding, and reports can be commissioned before a channel is bound.
            </p>
            <p>On the plant server, split the work the same way the screens are split here:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Field signals stay on the existing PLC or remote I/O. Digital, 4–20 mA, 0–10 V, pulse, RS485, Ethernet.</li>
              <li>One driver process per protocol family: Modbus TCP, Modbus RTU, OPC UA, MQTT, REST, plus S7, FINS, MC, and EtherNet/IP when that brand is on the line.</li>
              <li>Each channel has its own IP, port, poll, timeout, and reconnect. A dead session buffers samples and logs a data-quality event. It does not invent downtime.</li>
              <li>The state engine, counters, cycle time, downtime, alarms, quality, shifts, and OEE run as services on the calculated store. Raw samples and OEE results live in different PostgreSQL tables.</li>
              <li>The browser you are using is the HMI: desktop, panel PC, tablet, or phone, on the plant network. No cloud account is required for the shift to run.</li>
            </ul>
            <p>
              Suggested host: Ubuntu Server, Docker Compose with the API, this web app, PostgreSQL, Mosquitto, and Nginx. Keep writes disabled until a change-control procedure exists. Retention: raw samples for 90 days, OEE and downtime for 24 months, unless the quality system asks for longer.
            </p>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}

function NumField({
  label,
  value,
  onCommit,
  disabled,
  step,
}: {
  label: string;
  value: number;
  onCommit: (n: number) => void;
  disabled: boolean;
  step?: string;
}) {
  return (
    <Field label={label}>
      <TextInput
        key={`${label}-${value}`}
        defaultValue={value}
        disabled={disabled}
        step={step}
        inputMode="decimal"
        onBlur={(e) => {
          const next = Number(e.target.value);
          if (next > 0) onCommit(next);
        }}
      />
    </Field>
  );
}
