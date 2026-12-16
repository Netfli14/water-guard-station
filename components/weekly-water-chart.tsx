"use client";

import { useId } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { label: string; value: number; comparison?: number };

export default function WeeklyWaterChart({ data, name, comparison, unit, format, locale }: {
  data: Point[];
  name: string;
  comparison?: string;
  unit: string;
  format: (value:number)=>string;
  locale: string;
}) {
  const gradient = useId();
  return <ResponsiveContainer width="100%" height="100%" initialDimension={{width:320,height:225}}>
    <ComposedChart data={data} margin={{ top: 14, right: 24, bottom: 4, left: 0 }}>
      <defs>
        <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--tide)" stopOpacity=".29" />
          <stop offset="1" stopColor="var(--tide)" stopOpacity=".015" />
        </linearGradient>
      </defs>
      <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" vertical={false} />
      <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={14} />
      <YAxis width={44} tick={{ fill: "var(--muted)", fontSize: 11 }} tickLine={false} axisLine={false}
        domain={["auto", "auto"]} tickCount={5} tickFormatter={value=>Number(value).toLocaleString(locale)} />
      <Tooltip cursor={{stroke:"var(--muted)",strokeDasharray:"4 4"}}
        formatter={v => format(Number(v)) + (unit ? " " + unit : "")}
        contentStyle={{ background:"var(--deep-water)", border:"1px solid var(--border)", borderRadius:10, color:"var(--text)", fontSize:13 }} />
      <Area dataKey="value" name={name} type="linear" stroke="var(--tide)" strokeWidth={3}
        dot={{ r:4, fill:"var(--surface)", strokeWidth:2 }} activeDot={{r:6}} fill={`url(#${gradient})`} isAnimationActive={false}/>
      {comparison && <Line dataKey="comparison" name={comparison} type="linear" stroke="var(--sun)" strokeDasharray="7 4"
        strokeWidth={2.5} dot={{ r:3, fill:"var(--sun)" }} isAnimationActive={false}/>}
    </ComposedChart>
  </ResponsiveContainer>;
}
