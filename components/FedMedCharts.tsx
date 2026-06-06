"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { Card } from "@/components/Card";
import type { FedMedChartData } from "@/lib/fedmed-artifacts";

type FedMedChartsProps = {
  charts: FedMedChartData;
};

const axisColor = "#8aa39d";
const gridColor = "rgba(255,255,255,0.08)";

export function FedMedCharts({ charts }: FedMedChartsProps) {
  if (!charts.hasMethodMetrics) {
    return (
      <Card>
        <h2 className="text-2xl font-black">Evidence charts unavailable</h2>
        <p className="mt-3 leading-7 text-white/70">
          Imported summary metrics are missing, so MedX is not estimating chart values.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <ChartPanel title="F1 comparison" description="Threshold-sensitive mean F1 by method.">
        <div className="min-w-[520px]">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={charts.methods}>
            <CartesianGrid stroke={gridColor} vertical={false} />
            <XAxis dataKey="method" stroke={axisColor} tickLine={false} interval={0} />
            <YAxis stroke={axisColor} tickLine={false} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="f1" name="F1 mean" fill="#70e0ca" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>

      <ChartPanel title="ROC-AUC comparison" description="Mean ROC-AUC by method from FedMed summary.">
        <div className="min-w-[520px]">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={charts.methods}>
            <CartesianGrid stroke={gridColor} vertical={false} />
            <XAxis dataKey="method" stroke={axisColor} tickLine={false} interval={0} />
            <YAxis stroke={axisColor} tickLine={false} domain={[0.55, 0.66]} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="rocAuc" name="ROC-AUC mean" fill="#80b7ff" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>

      <ChartPanel title="Loss comparison" description="Mean evaluation loss by method; lower is better.">
        <div className="min-w-[520px]">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={charts.methods}>
            <CartesianGrid stroke={gridColor} vertical={false} />
            <XAxis dataKey="method" stroke={axisColor} tickLine={false} interval={0} />
            <YAxis stroke={axisColor} tickLine={false} domain={[0.19, 0.225]} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="loss" name="Loss mean" fill="#f0b968" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartPanel>

      <ChartPanel title="DP privacy-utility" description="DP epsilon vs ROC-AUC for methods with exported epsilon.">
        {charts.hasPrivacyUtility ? (
          <div className="min-w-[520px]">
            <ResponsiveContainer width="100%" height={280}>
              <ScatterChart>
              <CartesianGrid stroke={gridColor} />
              <XAxis dataKey="epsilon" name="epsilon" stroke={axisColor} tickLine={false} type="number" />
              <YAxis dataKey="rocAuc" name="ROC-AUC" stroke={axisColor} tickLine={false} type="number" domain={[0.55, 0.62]} />
              <Tooltip content={<ChartTooltip />} />
              <Legend />
              <Scatter data={charts.privacyUtility} fill="#f38c96" name="DP run" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="grid h-[280px] place-items-center rounded-lg border border-white/10 bg-white/5 p-6 text-center text-white/65">
            DP epsilon data is unavailable in imported artifacts.
          </div>
        )}
      </ChartPanel>
    </div>
  );
}

function ChartPanel({
  title,
  description,
  children
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <h2 className="text-2xl font-black">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-white/62">{description}</p>
      <div className="mt-5 overflow-x-auto pb-2">{children}</div>
    </Card>
  );
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number }>; label?: string }) {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="rounded-lg border border-white/15 bg-night/95 p-3 text-sm shadow-card">
      {label ? <p className="mb-2 font-bold text-white">{label}</p> : null}
      {payload.map((item) => (
        <p key={item.name} className="text-white/72">
          {item.name}: {formatTooltipValue(item.value)}
        </p>
      ))}
    </div>
  );
}

function formatTooltipValue(value: number) {
  return Number.isFinite(value) ? value.toFixed(4) : "Unavailable";
}
