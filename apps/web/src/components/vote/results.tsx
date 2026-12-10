import { motion } from "motion/react";
import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from "recharts";
import { type ChartConfig, ChartContainer } from "@/components/ui/chart";
import { OPTIONS, type TallyResult } from "@/lib/election";
import { cn } from "@/lib/utils";

const config = { votes: { label: "Votes", color: "var(--chart-2)" } } satisfies ChartConfig;

export function Results({ result, caption }: { result: TallyResult; caption?: string }) {
  const known = new Set<string>(OPTIONS.map((o) => o.id));
  const keys = [
    ...OPTIONS.map((o) => o.id as string),
    ...Object.keys(result.tally)
      .filter((k) => !known.has(k))
      .sort(),
  ];
  const data = keys.map((k) => ({ option: k, votes: result.tally[k] ?? 0 }));
  const max = Math.max(...data.map((d) => d.votes));
  const total = result.n || 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}
    >
      <div className="grid grid-cols-3 divide-x rounded-lg border">
        <Stat label="Ballots" value={result.n.toLocaleString()} />
        <Stat label="Decrypt + count" value={`${result.dt.toLocaleString()} ms`} />
        <Stat
          label="Throughput"
          value={result.dt > 0 ? `${Math.round((result.n / result.dt) * 1000).toLocaleString()}/s` : "—"}
        />
      </div>

      <div className="mt-6 grid items-center gap-6 md:grid-cols-[1fr_200px]">
        <ChartContainer config={config} className="aspect-auto h-44 w-full">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ left: 0, right: 40, top: 0, bottom: 0 }}
            barCategoryGap={10}
          >
            <XAxis type="number" hide domain={[0, Math.max(max, 1)]} />
            <YAxis
              type="category"
              dataKey="option"
              tickLine={false}
              axisLine={false}
              width={28}
              tick={{ fontFamily: "var(--font-mono)", fontSize: 12 }}
            />
            <Bar
              dataKey="votes"
              radius={4}
              isAnimationActive
              animationDuration={700}
              background={{ fill: "var(--muted)", radius: 4 }}
            >
              {data.map((d) => (
                <Cell key={d.option} fill={d.votes === max && max > 0 ? "var(--chart-1)" : "var(--chart-2)"} />
              ))}
              <LabelList dataKey="votes" position="right" className="fill-foreground font-mono" fontSize={12} />
            </Bar>
          </BarChart>
        </ChartContainer>

        <ul className="space-y-2 text-sm">
          {data.map((d) => {
            const lead = d.votes === max && max > 0;
            return (
              <li key={d.option} className="flex items-baseline justify-between gap-3">
                <span className={cn("flex items-center gap-2", lead && "font-medium")}>
                  <span className={cn("size-2 rounded-full", lead ? "bg-chart-1" : "bg-chart-2")} />
                  Option {d.option}
                </span>
                <span className="font-mono tabular-nums text-muted-foreground">
                  {((d.votes / total) * 100).toFixed(1)}%
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      {caption && <p className="mt-4 text-xs text-muted-foreground">{caption}</p>}
    </motion.div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-3">
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-lg tabular-nums tracking-tight">{value}</div>
    </div>
  );
}
