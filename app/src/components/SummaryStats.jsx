import React from 'react';
import { Bike, Calendar, CloudRain, Sun, Thermometer } from 'lucide-react';

function formatAvg(v) {
  if (v === null || Number.isNaN(v)) return '—';
  return v >= 10 ? v.toFixed(1) : v.toFixed(2);
}

export default function SummaryStats({ stats, meta, selectedStation }) {
  const pct = stats.overallRainChangePct;
  const pctText =
    pct === null ? null : `${pct >= 0 ? '+' : ''}${pct.toFixed(0)}%`;

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
      <div className="flex items-center gap-2.5">
        <div
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-teal-600 to-blue-600 text-white"
          aria-hidden="true"
        >
          <Bike size={18} />
        </div>
        <div>
          <h1 className="text-[15px] font-bold leading-tight tracking-tight text-slate-900">
            Ljubljana Bike-Sharing &amp; Weather
          </h1>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Historical activity ({meta.dateRange[0]} to {meta.dateRange[1]}) &middot;{' '}
            {meta.stationCount} stations &middot; Rainy hour &ge; {meta.rainThresholdMm} mm
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[96px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Bike size={11} />
            {selectedStation ? 'Station Trips' : 'Filtered Trips'}
          </div>
          <div className="mt-0.5 text-sm font-bold text-slate-900">
            {stats.displayedTrips.toLocaleString()}
          </div>
        </div>

        <div className="min-w-[96px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Calendar size={11} />
            Active Days
          </div>
          <div className="mt-0.5 flex items-baseline gap-1 text-sm font-bold text-slate-900">
            {stats.activeDaysCount}
            <span className="text-[11px] font-medium text-slate-500">
              / {meta.activeDays}
            </span>
          </div>
        </div>

        <div className="min-w-[96px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Sun size={11} className="text-amber-600" />
            Dry Avg / hr
          </div>
          <div className="mt-0.5 text-sm font-bold text-amber-700">
            {formatAvg(stats.dryAvgHr)}
          </div>
        </div>

        <div className="min-w-[104px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <CloudRain size={11} className="text-blue-600" />
            Rainy Avg / hr
          </div>
          <div className="mt-0.5 flex items-baseline gap-1.5 text-sm font-bold text-blue-700">
            {formatAvg(stats.rainyAvgHr)}
            {pctText && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  pct <= 0
                    ? 'bg-red-100 text-red-700'
                    : 'bg-green-100 text-green-700'
                }`}
              >
                {pctText}
              </span>
            )}
          </div>
        </div>

        <div className="min-w-[92px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            <Thermometer size={11} />
            Mean Temp
          </div>
          <div className="mt-0.5 text-sm font-bold text-slate-900">
            {stats.meanTemp !== null ? `${stats.meanTemp.toFixed(1)}°C` : '—'}
          </div>
        </div>
      </div>
    </header>
  );
}
