import { Field, PageHead, Panel, Select, TextInput } from "@/components/ui";
import { lineSnapshot, productOf } from "@/lib/oee/calc";
import { int, pct } from "@/lib/oee/format";
import { canSupervise, useOperator, usePlant } from "@/lib/oee/store";
import type { OrderStatus } from "@/lib/oee/types";

export function OrdersView() {
  const plant = usePlant((s) => s.plant);
  const updateOrder = usePlant((s) => s.updateOrder);
  const updateProduct = usePlant((s) => s.updateProduct);
  const operator = useOperator();
  const line = lineSnapshot(plant);
  const product = productOf(plant);
  const editable = canSupervise(operator.role);
  const progress = plant.order.targetBottles > 0 ? Math.min(1, line.goodBottles / plant.order.targetBottles) : 0;

  return (
    <div className="space-y-5">
      <PageHead
        kicker={plant.order.batchCode}
        title="Orders and products"
        lede="Conversions are applied when counters are read. Changing bottles per carton changes the finished-bottle figure without rewriting the carton counter."
      />
      <Panel title={plant.order.id}>
        <p className="text-sm text-muted">{product.name} · status {plant.order.status}</p>
        <p className="mt-3 font-mono text-4xl tabular-nums">{int(line.goodBottles)}</p>
        <p className="text-sm text-muted">of {int(plant.order.targetBottles)} bottles · {pct(progress)}</p>
        <div className="mt-3 h-2 rounded-full bg-surface-3">
          <div className="h-2 rounded-full bg-primary" style={{ width: `${progress * 100}%` }} />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Status">
            <Select
              value={plant.order.status}
              disabled={!editable}
              onChange={(e) => updateOrder({ status: e.target.value as OrderStatus })}
            >
              <option value="planned">planned</option>
              <option value="running">running</option>
              <option value="held">held</option>
              <option value="complete">complete</option>
            </Select>
          </Field>
          <Field label="Product">
            <Select
              value={plant.order.productId}
              disabled={!editable}
              onChange={(e) => updateOrder({ productId: e.target.value })}
            >
              {plant.products.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Target bottles">
            <TextInput
              defaultValue={plant.order.targetBottles}
              key={plant.order.targetBottles}
              disabled={!editable}
              inputMode="numeric"
              onBlur={(e) => {
                const value = Number(e.target.value);
                if (value > 0) updateOrder({ targetBottles: value });
              }}
            />
          </Field>
          <Field label="Batch">
            <TextInput
              defaultValue={plant.order.batchCode}
              key={plant.order.batchCode}
              disabled={!editable}
              onBlur={(e) => updateOrder({ batchCode: e.target.value || plant.order.batchCode })}
            />
          </Field>
        </div>
        {!editable ? <p className="mt-3 text-xs text-muted">Operators can view the order. Supervisors release it.</p> : null}
        {plant.order.status !== "running" ? (
          <p className="mt-3 text-sm text-copper">While this order is not running, every machine idles. Faults already latched still show.</p>
        ) : null}
      </Panel>
      <div className="grid gap-3 lg:grid-cols-2">
        {plant.products.map((item) => (
          <Panel key={item.id} title={item.name}>
            <p className="font-mono text-xs text-muted">{item.sku}</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Num label="ml / bottle" value={item.bottleMl} disabled={!editable} onCommit={(n) => updateProduct(item.id, { bottleMl: n })} />
              <Num label="Bottles / carton" value={item.bottlesPerCarton} disabled={!editable} onCommit={(n) => updateProduct(item.id, { bottlesPerCarton: n })} />
              <Num label="Cartons / pallet" value={item.cartonsPerPallet} disabled={!editable} onCommit={(n) => updateProduct(item.id, { cartonsPerPallet: n })} />
              <Num label="Bottles / batch" value={item.bottlesPerBatch} disabled={!editable} onCommit={(n) => updateProduct(item.id, { bottlesPerBatch: n })} />
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}

function Num({ label, value, onCommit, disabled }: { label: string; value: number; onCommit: (n: number) => void; disabled: boolean }) {
  return (
    <Field label={label}>
      <TextInput
        key={value}
        defaultValue={value}
        disabled={disabled}
        inputMode="numeric"
        onBlur={(e) => {
          const next = Number(e.target.value);
          if (next > 0) onCommit(next);
        }}
      />
    </Field>
  );
}
