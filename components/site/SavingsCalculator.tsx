"use client";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

// Landing → Planes: "¿Te conviene?". Plain arithmetic with the visitor's own
// numbers; the discounts depend on each business, so nothing here is a promise.

const MONTHLY = 15;
const ANNUAL_PER_MONTH = 12.5;
const usd = (n: number) => "$" + n.toFixed(2);

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-[15px] text-[var(--muted)]">
          {label}
        </label>
        <output htmlFor={id} className="text-lg font-semibold tabular-nums tracking-[-0.02em]">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 h-2 w-full cursor-pointer accent-[var(--iris)]"
      />
    </div>
  );
}

export default function SavingsCalculator() {
  const [uses, setUses] = useState(12);
  const [perUse, setPerUse] = useState(2);
  const saved = uses * perUse;
  const net = saved - ANNUAL_PER_MONTH;
  const breakEven = Math.ceil(ANNUAL_PER_MONTH / perUse);
  return (
    <div className="mx-auto mt-16 grid max-w-[1080px] gap-8 rounded-[30px] bg-[var(--surface)] p-7 sm:mt-24 sm:p-10 md:grid-cols-2 md:gap-12">
      <div>
        <h3 className="text-2xl font-semibold tracking-[-0.03em]">¿Te conviene?</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">
          Mueve los números a tu medida. Cada comercio define su descuento: en la
          app ves cuánto ahorras en cada uno.
        </p>
        <div className="mt-8 flex flex-col gap-7">
          <Slider
            label="Usos de beneficios al mes"
            value={uses}
            min={1}
            max={40}
            step={1}
            display={String(uses)}
            onChange={setUses}
          />
          <Slider
            label="Ahorro promedio por uso"
            value={perUse}
            min={0.5}
            max={5}
            step={0.25}
            display={usd(perUse)}
            onChange={setPerUse}
          />
        </div>
      </div>
      <div className="flex flex-col justify-center rounded-[24px] bg-white p-7 shadow-[0_18px_40px_-28px_rgba(11,18,32,0.35)]">
        <p className="text-[15px] text-[var(--muted)]">Ahorrarías al mes</p>
        <p className="mt-1 text-5xl font-semibold tabular-nums tracking-[-0.045em]" aria-live="polite">
          {usd(saved)}
        </p>
        <dl className="mt-6 flex flex-col gap-3 border-t border-[var(--line)] pt-6 text-[15px]">
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--muted)]">Plan anual (por mes)</dt>
            <dd className="tabular-nums">{usd(ANNUAL_PER_MONTH)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--muted)]">Plan mensual</dt>
            <dd className="tabular-nums">{usd(MONTHLY)}</dd>
          </div>
          <div className="flex justify-between gap-4 font-semibold">
            <dt>{net >= 0 ? "Te quedan, con el plan anual" : "Te faltan, con el plan anual"}</dt>
            <dd className={cn("tabular-nums", net >= 0 ? "text-[var(--iris)]" : undefined)}>
              {usd(Math.abs(net))}
            </dd>
          </div>
        </dl>
        <p className="mt-5 text-[14px] leading-relaxed text-[var(--muted)]">
          Con {usd(perUse)} por uso, el plan anual se paga con {breakEven}{" "}
          {breakEven === 1 ? "uso" : "usos"} al mes.
        </p>
      </div>
    </div>
  );
}
