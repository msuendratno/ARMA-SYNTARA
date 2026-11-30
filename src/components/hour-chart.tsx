import { useEffect, useState } from "react";

export function HourChart({ data }: { data: { label: string; bottles: number }[] }) {
  const [lib, setLib] = useState<typeof import("recharts") | null>(null);
  useEffect(() => {
    void import("recharts").then(setLib);
  }, []);
  if (!lib) {
    return <div className="flex h-56 items-center justify-center rounded-md bg-surface-2 text-sm text-muted">Loading chart</div>;
  }
  const { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } = lib;
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--color-border)" vertical={false} />
          <XAxis dataKey="label" stroke="var(--color-muted)" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis stroke="var(--color-muted)" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
          <Tooltip
            cursor={{ fill: "var(--color-surface-3)" }}
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: 8,
              color: "var(--color-fg)",
            }}
          />
          <Bar dataKey="bottles" name="Good bottles" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
