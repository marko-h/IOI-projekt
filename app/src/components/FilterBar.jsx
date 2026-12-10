import React from 'react';
import { CloudRain, RotateCcw, Sun, Thermometer } from 'lucide-react';
import { SEASON_NAMES } from '../utils/aggregations';

function segClass(active, activeStyle = 'bg-white font-semibold text-slate-900 shadow-sm') {
  return `inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11.5px] font-medium transition ${
    active ? activeStyle : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'
  }`;
}

export default function FilterBar({
  meta,
  filters,
  isDefault,
  onChange,
  onReset,
}) {
  const minBound = Math.floor(meta.tempBounds[0]);
  const maxBound = Math.ceil(meta.tempBounds[1]);
  const dates = meta.dates;

  const fillLeftPct = ((filters.tempMin - minBound) / (maxBound - minBound)) * 100;
  const fillRightPct = ((filters.tempMax - minBound) / (maxBound - minBound)) * 100;

  const handleStartDate = (e) => {
    const idx = dates.indexOf(e.target.value);
    if (idx !== -1) onChange({ startDateIdx: Math.min(idx, filters.endDateIdx) });
  };

  const handleEndDate = (e) => {
    const idx = dates.indexOf(e.target.value);
    if (idx !== -1) onChange({ endDateIdx: Math.max(idx, filters.startDateIdx) });
  };

  const tempPresets = [
    { label: 'All', min: minBound, max: maxBound },
    { label: '< 5°', min: minBound, max: 5 },
    { label: '5–18°', min: 5, max: 18 },
    { label: '> 18°', min: 18, max: maxBound },
  ];

  return (
    <section
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-sm"
      aria-label="Dashboard filters"
    >
      {/* Rainfall */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Rainfall
          <span className="rounded-full bg-blue-100 px-1.5 text-[9.5px] font-medium normal-case tracking-normal text-blue-700">
            Map &amp; Timeline
          </span>
        </div>
        <div
          className="inline-flex gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="Rainfall condition"
        >
          <button
            type="button"
            className={segClass(filters.rainfall === 'all')}
            onClick={() => onChange({ rainfall: 'all' })}
          >
            All hours
          </button>
          <button
            type="button"
            className={segClass(filters.rainfall === 'dry', 'bg-amber-100 font-semibold text-amber-900')}
            onClick={() => onChange({ rainfall: 'dry' })}
          >
            <Sun size={12} />
            Dry
          </button>
          <button
            type="button"
            className={segClass(filters.rainfall === 'rainy', 'bg-blue-100 font-semibold text-blue-800')}
            onClick={() => onChange({ rainfall: 'rainy' })}
          >
            <CloudRain size={12} />
            Rainy
          </button>
        </div>
      </div>

      {/* Day Type */}
      <div className="flex flex-col gap-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Day Type
        </div>
        <div
          className="inline-flex gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="Weekday or weekend"
        >
          {[
            ['all', 'All'],
            ['weekday', 'Weekday'],
            ['weekend', 'Weekend'],
          ].map(([val, label]) => (
            <button
              key={val}
              type="button"
              className={segClass(filters.dayType === val)}
              onClick={() => onChange({ dayType: val })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Season */}
      <div className="flex flex-col gap-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Season
        </div>
        <div
          className="inline-flex gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          role="group"
          aria-label="Season"
        >
          {['all', ...SEASON_NAMES].map((val) => (
            <button
              key={val}
              type="button"
              className={segClass(filters.season === val)}
              onClick={() => onChange({ season: val })}
            >
              {val === 'all' ? 'All' : val}
            </button>
          ))}
        </div>
      </div>

      {/* Temperature Range */}
      <div className="flex min-w-[215px] flex-col gap-1">
        <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          <Thermometer size={11} />
          Temperature:{' '}
          <strong className="font-bold text-slate-900">
            {filters.tempMin}°C – {filters.tempMax}°C
          </strong>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex h-6 w-36 items-center">
            <div className="absolute inset-x-0 h-1 rounded-full bg-slate-200" />
            <div
              className="absolute h-1 rounded-full bg-gradient-to-r from-blue-500 to-amber-500"
              style={{
                left: `${fillLeftPct}%`,
                width: `${Math.max(0, fillRightPct - fillLeftPct)}%`,
              }}
            />
            <input
              type="range"
              aria-label="Minimum temperature"
              className="temp-range pointer-events-none absolute h-1 w-full appearance-none bg-transparent"
              style={{ zIndex: filters.tempMin > maxBound - 3 ? 20 : 10 }}
              min={minBound}
              max={maxBound}
              step={1}
              value={filters.tempMin}
              onChange={(e) =>
                onChange({ tempMin: Math.min(Number(e.target.value), filters.tempMax) })
              }
            />
            <input
              type="range"
              aria-label="Maximum temperature"
              className="temp-range pointer-events-none absolute h-1 w-full appearance-none bg-transparent"
              style={{ zIndex: 15 }}
              min={minBound}
              max={maxBound}
              step={1}
              value={filters.tempMax}
              onChange={(e) =>
                onChange({ tempMax: Math.max(Number(e.target.value), filters.tempMin) })
              }
            />
          </div>

          <div className="flex gap-1">
            {tempPresets.map((p) => {
              const active = filters.tempMin === p.min && filters.tempMax === p.max;
              return (
                <button
                  key={p.label}
                  type="button"
                  className={`rounded border px-1.5 py-0.5 text-[10.5px] transition ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                  onClick={() => onChange({ tempMin: p.min, tempMax: p.max })}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Date Range */}
      <div className="flex flex-col gap-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Date Range
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="Start date"
            className="h-[27px] rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11.5px] text-slate-900"
            min={dates[0]}
            max={dates[filters.endDateIdx]}
            value={dates[filters.startDateIdx]}
            onChange={handleStartDate}
          />
          <span className="text-[11px] text-slate-500">to</span>
          <input
            type="date"
            aria-label="End date"
            className="h-[27px] rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11.5px] text-slate-900"
            min={dates[filters.startDateIdx]}
            max={dates[dates.length - 1]}
            value={dates[filters.endDateIdx]}
            onChange={handleEndDate}
          />
        </div>
      </div>

      <button
        type="button"
        disabled={isDefault}
        onClick={onReset}
        className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-900 transition hover:bg-slate-100 disabled:cursor-default disabled:opacity-40"
      >
        <RotateCcw size={13} />
        Reset
      </button>
    </section>
  );
}
