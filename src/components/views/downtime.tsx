import { useState } from "react";
import { Banner, Button, Field, Modal, PageHead, Panel, Select, TextInput } from "@/components/ui";
import { eventDuration, pareto } from "@/lib/oee/calc";
import { dur, plantClock } from "@/lib/oee/format";
import { canConfigure, useOperator, usePlant } from "@/lib/oee/store";
import { cn } from "@/lib/utils";

const FILTERS = ["Open", "Unassigned", "Availability", "Performance", "All"] as const;

export function DowntimeView() {
  const plant = usePlant((s) => s.plant);
  const classify = usePlant((s) => s.classify);
  const addCategory = usePlant((s) => s.addCategory);
  const setCategoryPlanned = usePlant((s) => s.setCategoryPlanned);
  const operator = useOperator();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Unassigned");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [category, setCategory] = useState("Mechanical Failure");
  const [comment, setComment] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const losses = pareto(plant);
  const max = losses[0]?.sec ?? 1;
  const rows = plant.events
    .filter((event) => {
      if (filter === "Open") return event.endSec == null;
      if (filter === "Unassigned") return event.category === "Unassigned";
      if (filter === "Availability") return event.availabilityLoss;
      if (filter === "Performance") return !event.availabilityLoss;
      return true;
    })
    .slice()
    .reverse();
  const active = plant.events.find((e) => e.id === activeId) ?? null;

  return (
    <div className="space-y-5">
      <PageHead
        kicker="Losses"
        title="Downtime"
        lede="A stop opens a record with a start time. Communication drops are not in this list — they sit on Links as data-quality events."
      />
      {plant.events.some((e) => e.category === "Unassigned" && e.availabilityLoss) ? (
        <Banner tone="warn">Unassigned stops still count against availability. Give them a category before the shift report.</Banner>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            className={cn("h-11 rounded-md border px-3 text-sm", filter === item ? "border-primary bg-primary text-primary-ink" : "border-border text-muted")}
            onClick={() => setFilter(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-5">
        <Panel title="Pareto" className="lg:col-span-2">
          <ul className="space-y-3">
            {losses.map((loss) => (
              <li key={loss.category}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{loss.category}{loss.planned ? " · planned" : ""}</span>
                  <span className="font-mono text-muted">{dur(loss.sec)}</span>
                </div>
                <div className="h-2 rounded-full bg-surface-3">
                  <div className="h-2 rounded-full bg-danger" style={{ width: `${(loss.sec / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Events" className="lg:col-span-3">
          <ul className="divide-y divide-border">
            {rows.length === 0 ? <li className="py-3 text-sm text-muted">Nothing in this filter.</li> : null}
            {rows.slice(0, 40).map((event) => {
              const machine = plant.machinesConfig.find((m) => m.id === event.machineId);
              return (
                <li key={event.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{machine?.name} · {event.category}</p>
                    <p className="text-sm text-muted">{event.reason}</p>
                    <p className="font-mono text-xs text-faint">
                      {plantClock(event.startSec)} · {dur(eventDuration(event.startSec, event.endSec, plant.elapsedSec))}
                      {event.availabilityLoss ? "" : " · performance"}
                      {event.comment ? ` · ${event.comment}` : ""}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setActiveId(event.id);
                      setCategory(event.category);
                      setComment(event.comment);
                    }}
                  >
                    Code
                  </Button>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
      <Panel title="Categories">
        <ul className="grid gap-2 sm:grid-cols-2">
          {plant.categories.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm">
              <span>{item.name}</span>
              <label className="flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={item.planned}
                  disabled={!canConfigure(operator.role)}
                  onChange={(e) => setCategoryPlanned(item.id, e.target.checked)}
                />
                Planned
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Planned categories are removed from loading time instead of hurting availability. Breaks are already outside loading time.</p>
        {canConfigure(operator.role) ? (
          <form
            className="mt-3 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addCategory(newCategory);
              setNewCategory("");
            }}
          >
            <TextInput value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="New category" className="max-w-xs" />
            <Button type="submit" variant="ghost">Add</Button>
          </form>
        ) : null}
      </Panel>
      <Modal
        open={active != null}
        title="Code this stop"
        onOpenChange={(open) => {
          if (!open) setActiveId(null);
        }}
      >
        {active ? (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              classify(active.id, category, comment);
              setActiveId(null);
            }}
          >
            <p className="text-sm text-muted">{active.reason}</p>
            <Field label="Category">
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {plant.categories.map((c) => (
                  <option key={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Comment">
              <TextInput value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What was found?" />
            </Field>
            <Button type="submit">Save code</Button>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
