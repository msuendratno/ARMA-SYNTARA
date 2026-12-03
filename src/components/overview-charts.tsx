import { useEffect, useState } from "react";

type RechartsModule = typeof import("recharts");

export interface TrendPoint {
  label: string;
  oee: number | null;
}

export interface StatusDatum {
  name: string;
  value: number;
  color: string;
}

function useRecharts() {
  const [charts, setCharts] = useState<RechartsModule | null>(null);
  useEffect(() => {
    void import("recharts").then(setCharts);
  }, []);
  return charts;
}

export function OeeTrendChart({ data }: { data: TrendPoint[] }) {
  const charts = useRecharts();
  if (!charts) return <ChartPlaceholder />;

  const { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } = charts;
  if (!data.some((point) => point.oee != null)) {
    return <ChartEmpty message="OEE trend will appear when production data is recorded." />;
  }

  return (
    <div className="h-56 w-full" role="img" aria-label="Hourly OEE trend for the current shift">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="var(--color-border)" vertical={false} />
          <XAxis dataKey="label" stroke="var(--color-muted)" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis
            domain={[0, "auto"]}
            tickFormatter={(value) => `${value}%`}
            stroke="var(--color-muted)"
            tick={{ fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <Tooltip
            formatter={(value) => [`${Number(value).toFixed(1)}%`, "OEE"]}
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: 8,
              color: "var(--color-fg)",
            }}
          />
          <Line
            type="monotone"
            dataKey="oee"
            name="OEE"
            stroke="var(--color-primary)"
            strokeWidth={2.5}
            dot={{ r: 3, fill: "var(--color-primary)", strokeWidth: 0 }}
            activeDot={{ r: 5, fill: "var(--color-primary)", stroke: "var(--color-surface)", strokeWidth: 2 }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ProductionStatusChart({ data, total }: { data: StatusDatum[]; total: number }) {
  const charts = useRecharts();
  if (!charts) return <ChartPlaceholder />;

  const { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } = charts;
  const activeData = data.filter((datum) => datum.value > 0);
  return (
    <div>
      <div className="relative mx-auto h-44 max-w-56" role="img" aria-label={`Production status for ${total} enabled machines`}>
        {total > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={activeData} dataKey="value" nameKey="name" innerRadius={56} outerRadius={76} paddingAngle={2} stroke="none">
                {activeData.map((datum) => <Cell key={datum.name} fill={datum.color} />)}
              </Pie>
              <Tooltip
                formatter={(value, name) => [value, name]}
                contentStyle={{
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  borderRadius: 8,
                  color: "var(--color-fg)",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center">
            <div className="size-36 rounded-full border-[1.15rem] border-surface-3" />
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-medium tabular-nums">{total}</span>
          <span className="text-xs text-muted">machines</span>
        </div>
      </div>
      <ul className="mt-1 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
        {data.map((datum) => (
          <li key={datum.name} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-muted">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: datum.color }} />
              <span className="truncate">{datum.name}</span>
            </span>
            <span className="font-mono tabular-nums">{datum.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChartPlaceholder() {
  return <div className="flex h-56 items-center justify-center text-sm text-muted" role="status">Loading chart</div>;
}

function ChartEmpty({ message }: { message: string }) {
  return <div className="flex h-56 items-center justify-center px-4 text-center text-sm text-muted">{message}</div>;
}
