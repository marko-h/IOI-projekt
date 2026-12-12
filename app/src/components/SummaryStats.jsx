import React from 'react';

function formatAvg(v) {
  if (v === null || Number.isNaN(v)) return '—';
  return v >= 10 ? v.toFixed(1) : v.toFixed(2);
}

export default function SummaryStats({ stats, meta, selectedStation }) {
  const pct = stats.overallRainChangePct;
  const pctText =
    pct === null ? null : `${pct >= 0 ? '+' : ''}${pct.toFixed(0)}%`;

  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-slate-300 bg-slate-50 px-4 py-2.5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h1 className="text-[15px] font-bold tracking-tight text-slate-900">
            Ljubljana Bike-Sharing &amp; Weather
          </h1>
          <span className="text-[11.5px] text-slate-500 tabular-nums">
            {meta.dateRange[0]} to {meta.dateRange[1]} &middot; {meta.stationCount} stations &middot; rain &ge; {meta.rainThresholdMm} mm
          </span>
        </div>
      </div>

      <dl className="flex flex-wrap items-center divide-x divide-slate-300">
        <div className="pr-3.5 first:pl-0">
          <dt className="text-[10.5px] font-medium text-slate-500">
            {selectedStation ? 'Station trips' : 'Trips'}
          </dt>
          <dd className="text-[14px] font-bold tabular-nums text-slate-900">
            {stats.displayedTrips.toLocaleString()}
          </dd>
        </div>

        <div className="px-3.5">
          <dt className="text-[10.5px] font-medium text-slate-500">Active days</dt>
          <dd className="text-[14px] font-bold tabular-nums text-slate-900">
            {stats.activeDaysCount}
            <span className="text-[11.5px] font-normal text-slate-500">/{meta.activeDays}</span>
          </dd>
        </div>

        <div className="px-3.5">
          <dt className="text-[10.5px] font-medium text-slate-500">Dry avg/hr</dt>
          <dd className="text-[14px] font-bold tabular-nums text-amber-600">
            {formatAvg(stats.dryAvgHr)}
          </dd>
        </div>

        <div className="px-3.5">
          <dt className="text-[10.5px] font-medium text-slate-500">Rainy avg/hr</dt>
          <dd className="flex items-baseline gap-1.5 text-[14px] font-bold tabular-nums text-blue-600">
            <span>{formatAvg(stats.rainyAvgHr)}</span>
            {pctText && (
              <span
                className={`text-[11.5px] font-semibold ${
                  pct <= 0 ? 'text-red-600' : 'text-emerald-600'
                }`}
              >
                ({pctText})
              </span>
            )}
          </dd>
        </div>

        <div className="pl-3.5">
          <dt className="text-[10.5px] font-medium text-slate-500">Mean temp</dt>
          <dd className="text-[14px] font-bold tabular-nums text-slate-900">
            {stats.meanTemp !== null ? `${stats.meanTemp.toFixed(1)}°C` : '—'}
          </dd>
        </div>
      </dl>
    </header>
  );
}
