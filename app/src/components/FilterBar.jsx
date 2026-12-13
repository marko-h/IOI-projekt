import { useEffect, useState } from 'react';

const MIN_PRECIP_THRESHOLD = 0.1;
const MAX_PRECIP_THRESHOLD = 15;

function parsePrecipInput(raw) {
  const parsed = parseFloat(raw.replace(',', '.'));
  return Number.isNaN(parsed) ? null : Math.round(parsed * 10) / 10;
}

function btnClass(active, activeStyle = 'bg-slate-900 text-white') {
  return `whitespace-nowrap px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
    active ? activeStyle : 'bg-white text-slate-700 hover:bg-slate-100 hover:text-slate-900'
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

  const [thresholdText, setThresholdText] = useState(String(filters.precipThreshold));

  useEffect(() => {
    setThresholdText(String(filters.precipThreshold));
  }, [filters.precipThreshold]);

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

  const handleThresholdChange = (e) => {
    const raw = e.target.value;
    setThresholdText(raw);
    const parsed = parsePrecipInput(raw);
    if (parsed !== null && parsed >= MIN_PRECIP_THRESHOLD && parsed <= MAX_PRECIP_THRESHOLD) {
      onChange({ precipThreshold: parsed });
    }
  };

  const handleThresholdBlur = () => {
    const parsed = parsePrecipInput(thresholdText);
    const clamped =
      parsed === null
        ? meta.rainThresholdMm
        : Math.max(MIN_PRECIP_THRESHOLD, Math.min(MAX_PRECIP_THRESHOLD, parsed));
    setThresholdText(String(clamped));
    if (clamped !== filters.precipThreshold) {
      onChange({ precipThreshold: clamped });
    }
  };

  const tempPresets = [
    { label: 'All', min: minBound, max: maxBound },
    { label: '<5°', min: minBound, max: 5 },
    { label: '5–18°', min: 5, max: 18 },
    { label: '>18°', min: 18, max: maxBound },
  ];

  return (
    <section
      className="flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-slate-300 bg-white px-4 py-1.5"
      aria-label="Dashboard filters"
    >
      <div className="flex items-center gap-1.5">
        <span
          className="text-[11px] font-medium text-slate-600"
          title="Precipitation (rain + snow). Dry/Wet filters the map and timeline; the hourly chart always compares both."
        >
          Precipitation
        </span>
        <div
          className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300"
          role="group"
          aria-label="Precipitation condition"
        >
          <button
            type="button"
            className={btnClass(filters.precipMode === 'all')}
            onClick={() => onChange({ precipMode: 'all' })}
          >
            All
          </button>
          <button
            type="button"
            className={btnClass(filters.precipMode === 'dry', 'bg-amber-600 text-white')}
            onClick={() => onChange({ precipMode: 'dry' })}
          >
            Dry
          </button>
          <button
            type="button"
            className={btnClass(filters.precipMode === 'wet', 'bg-blue-600 text-white')}
            onClick={() => onChange({ precipMode: 'wet' })}
          >
            Wet
          </button>
        </div>

        <label
          className="inline-flex items-center gap-1 text-[11px] text-slate-500"
          title="Minimum hourly precipitation (mm/h) counted as a wet hour"
        >
          <span>&ge;</span>
          <input
            type="number"
            aria-label="Wet hour precipitation threshold (mm/h)"
            className="h-[26px] w-[46px] rounded-[3px] border border-slate-300 bg-white px-1.5 text-[11px] tabular-nums text-slate-900"
            min={MIN_PRECIP_THRESHOLD}
            max={MAX_PRECIP_THRESHOLD}
            step={0.1}
            value={thresholdText}
            onChange={handleThresholdChange}
            onBlur={handleThresholdBlur}
          />
          <span>mm/h</span>
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-medium text-slate-600">Days</span>
        <div
          className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300"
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
              className={btnClass(filters.dayType === val)}
              onClick={() => onChange({ dayType: val })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-medium text-slate-600">Season</span>
        <div
          className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300"
          role="group"
          aria-label="Season"
        >
          {['all', ...meta.seasons].map((val) => (
            <button
              key={val}
              type="button"
              className={btnClass(filters.season === val)}
              onClick={() => onChange({ season: val })}
            >
              {val === 'all' ? 'All' : val}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-medium text-slate-600">
          Temp{' '}
          <span className="inline-block min-w-[82px] font-semibold tabular-nums text-slate-900">
            {filters.tempMin}°C <span className="font-normal text-slate-400">to</span> {filters.tempMax}°C
          </span>
        </span>
        <div className="relative flex h-5 w-24 items-center">
          <div className="absolute inset-x-0 h-[3px] bg-slate-200" />
          <div
            className="absolute h-[3px] bg-slate-800"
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
        <div className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300">
          {tempPresets.map((p) => {
            const active = filters.tempMin === p.min && filters.tempMax === p.max;
            return (
              <button
                key={p.label}
                type="button"
                className={`cursor-pointer px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
                onClick={() => onChange({ tempMin: p.min, tempMax: p.max })}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-medium text-slate-600">Dates</span>
        <input
          type="date"
          aria-label="Start date"
          className="h-[26px] rounded-[3px] border border-slate-300 bg-white px-1.5 text-[11px] tabular-nums text-slate-900"
          min={dates[0]}
          max={dates[filters.endDateIdx]}
          value={dates[filters.startDateIdx]}
          onChange={handleStartDate}
        />
        <span className="text-[11px] text-slate-400">–</span>
        <input
          type="date"
          aria-label="End date"
          className="h-[26px] rounded-[3px] border border-slate-300 bg-white px-1.5 text-[11px] tabular-nums text-slate-900"
          min={dates[filters.startDateIdx]}
          max={dates[dates.length - 1]}
          value={dates[filters.endDateIdx]}
          onChange={handleEndDate}
        />
      </div>

      <button
        type="button"
        disabled={isDefault}
        onClick={onReset}
        className="ml-auto cursor-pointer rounded-[3px] border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 transition-colors hover:bg-slate-100 disabled:cursor-default disabled:opacity-40"
      >
        Reset
      </button>
    </section>
  );
}
