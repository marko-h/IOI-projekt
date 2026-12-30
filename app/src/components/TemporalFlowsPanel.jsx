import { useMemo, useState } from 'react';
import { interpolateYlGnBu, max } from 'd3';
import { formatHourRange, formatRate, formatSignedPct } from '../utils/aggregations';

const MAX_ROWS = 30;
const HOURS = Array.from({ length: 24 }, (_, i) => i);

const SORT_OPTIONS = [
  ['volume', 'Volume'],
  ['peak', 'Peak hour'],
];

const SCALE_OPTIONS = [
  ['all', 'All'],
  ['route', 'Per route'],
];

function shortName(name) {
  const idx = name.indexOf(' - ');
  return idx > 0 && idx <= 22 ? name.slice(0, idx) : name;
}

function deltaColorClass(delta) {
  if (delta === null) return 'text-slate-400';
  return delta <= 0 ? 'text-red-600' : 'text-emerald-600';
}

export default function TemporalFlowsPanel({
  flows,
  selectedStation,
  selectedRoute,
  startHour,
  endHour,
  hoveredFlowPair,
  onHoverFlowPair,
  onSelectRoute,
  onClearHours,
  onOpenOverview,
}) {
  const [sortBy, setSortBy] = useState('volume');
  const [scaleMode, setScaleMode] = useState('all');
  const [hoverInfo, setHoverInfo] = useState(null);

  const isHourBrushed = startHour > 0 || endHour < 23;

  const visibleRows = useMemo(() => {
    const ranked = isHourBrushed
      ? [...flows]
          .filter((f) => f.windowTrips > 0)
          .sort((a, b) => b.windowTrips - a.windowTrips || b.totalTrips - a.totalTrips)
      : flows;
    const topPool = ranked.slice(0, MAX_ROWS);
    if (sortBy === 'volume') return topPool;
    return [...topPool].sort((a, b) =>
      a.peakHour !== b.peakHour ? a.peakHour - b.peakHour : a.meanHour - b.meanHour
    );
  }, [flows, isHourBrushed, sortBy]);

  const globalMaxCell = useMemo(
    () => Math.max(1, max(visibleRows, (r) => r.peakVal) || 1),
    [visibleRows]
  );

  const selectedFlow = useMemo(() => {
    if (!selectedRoute) return null;
    return (
      flows.find(
        (f) => f.origin.id === selectedRoute.origin.id && f.dest.id === selectedRoute.dest.id
      ) || null
    );
  }, [flows, selectedRoute]);

  const activeInfo = hoverInfo || (selectedFlow ? { flow: selectedFlow, hour: null } : null);
  const hoveredHr = hoverInfo?.hour ?? null;

  const getCellFill = (val, rowPeak) => {
    if (val <= 0) return '#f1f5f9';
    const denom = scaleMode === 'route' ? Math.max(1, rowPeak) : globalMaxCell;
    return interpolateYlGnBu(0.14 + 0.82 * Math.sqrt(val / denom));
  };

  return (
    <section
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white"
      aria-label="Temporal origin-destination flows"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <h2 className="text-[12.5px] font-semibold text-slate-900">
              Temporal OD Flows
            </h2>
            <div className="flex items-center gap-1 text-[10.5px] tabular-nums text-slate-500">
              <span>0</span>
              <span
                className="h-2 w-14 rounded-[2px] border border-slate-200"
                style={{
                  background: `linear-gradient(to right, #f1f5f9, ${interpolateYlGnBu(
                    0.35
                  )}, ${interpolateYlGnBu(0.68)}, ${interpolateYlGnBu(0.96)})`,
                }}
              />
              <span>{scaleMode === 'route' ? 'Route peak' : `${globalMaxCell} trips`}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
            <span className="truncate">
              {selectedStation && !selectedRoute
                ? `Top ${visibleRows.length} routes touching ${selectedStation.name}`
                : `Top ${visibleRows.length} routes × 24h`}
              {' · hover to trace, click to select'}
            </span>
            {isHourBrushed && (
              <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-indigo-700">
                &middot; {formatHourRange(startHour, endHour)}
                <button
                  type="button"
                  className="cursor-pointer rounded-[3px] border border-slate-300 bg-white px-1 py-0 text-[10px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  onClick={onClearHours}
                >
                  Clear
                </button>
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1">
            <span className="text-[10.5px] font-medium text-slate-500">Sort</span>
            <div
              className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300"
              role="group"
              aria-label="Sort routes"
            >
              {SORT_OPTIONS.map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`cursor-pointer px-1.5 py-0.5 text-[10.5px] font-medium transition-colors ${
                    sortBy === val
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  onClick={() => setSortBy(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10.5px] font-medium text-slate-500">Scale</span>
            <div
              className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300"
              role="group"
              aria-label="Color scale"
            >
              {SCALE_OPTIONS.map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`cursor-pointer px-1.5 py-0.5 text-[10.5px] font-medium transition-colors ${
                    scaleMode === val
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  onClick={() => setScaleMode(val)}
                  title={
                    val === 'route'
                      ? 'Scale color intensity to each route’s own peak hour'
                      : 'Share one color scale across all visible routes'
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 grid grid-cols-[minmax(138px,1.25fr)_minmax(0,2.3fr)_72px] items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1 text-[10px] font-medium text-slate-500">
          <span>Origin &rarr; Destination</span>
          <div className="grid grid-cols-24 gap-[1px]">
            {HOURS.map((hr) => {
              const inWin = hr >= startHour && hr <= endHour;
              const isHoveredHr = hoveredHr === hr;
              const showLabel =
                isHoveredHr ||
                ((hr % 3 === 0 || hr === 23) &&
                  (hoveredHr === null || Math.abs(hr - hoveredHr) > 1));
              return (
                <span
                  key={hr}
                  className={`flex items-center justify-center tabular-nums leading-none ${
                    isHoveredHr
                      ? 'font-bold text-slate-900'
                      : isHourBrushed && inWin
                        ? 'font-bold text-indigo-700'
                        : isHourBrushed
                          ? 'text-slate-300'
                          : 'text-slate-500'
                  }`}
                >
                  {showLabel ? String(hr).padStart(2, '0') : '·'}
                </span>
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-1.5 text-right">
            <span>Trips</span>
            <span className="w-[30px]" title="Wet-hour rate change">
              Wet
            </span>
          </div>
        </div>

        {visibleRows.length === 0 ? (
          <div className="grid min-h-[120px] place-items-center px-3 text-xs text-slate-500">
            No origin-destination routes match the current filters.
          </div>
        ) : (
          <div
            className="divide-y divide-slate-100 py-0.5"
            onMouseLeave={() => {
              setHoverInfo(null);
              onHoverFlowPair(null);
            }}
          >
            {visibleRows.map((flow) => {
              const isSelected =
                selectedRoute &&
                selectedRoute.origin.id === flow.origin.id &&
                selectedRoute.dest.id === flow.dest.id;
              const isHovered =
                hoveredFlowPair &&
                hoveredFlowPair.originIdx === flow.originIdx &&
                hoveredFlowPair.destIdx === flow.destIdx;

              return (
                <div
                  key={flow.key}
                  className={`grid cursor-pointer grid-cols-[minmax(138px,1.25fr)_minmax(0,2.3fr)_72px] items-center gap-2 px-3 py-[3px] transition-colors ${
                    isSelected
                      ? 'bg-rose-50'
                      : isHovered
                        ? 'bg-indigo-50/80'
                        : 'hover:bg-slate-50'
                  }`}
                  onMouseEnter={() => {
                    onHoverFlowPair({ originIdx: flow.originIdx, destIdx: flow.destIdx });
                    setHoverInfo({ flow, hour: null });
                  }}
                  onClick={() => onSelectRoute(flow.originIdx, flow.destIdx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectRoute(flow.originIdx, flow.destIdx);
                    }
                  }}
                >
                  <span
                    className={`truncate text-[11px] font-medium ${
                      isSelected ? 'text-rose-700' : 'text-slate-800'
                    }`}
                    title={`${flow.origin.name} → ${flow.dest.name}`}
                  >
                    {shortName(flow.origin.name)} &rarr; {shortName(flow.dest.name)}
                  </span>

                  <div
                    className="grid grid-cols-24 gap-[1px]"
                    onMouseLeave={() =>
                      setHoverInfo((cur) => (cur ? { ...cur, hour: null } : null))
                    }
                  >
                    {flow.hourlyTrips.map((val, hr) => {
                      const inWin = hr >= startHour && hr <= endHour;
                      const isHoveredCell =
                        hoverInfo?.flow.key === flow.key && hoverInfo.hour === hr;
                      return (
                        <span
                          key={hr}
                          className={`h-[14px] rounded-[1px] ${
                            isHoveredCell ? 'ring-1 ring-slate-900/50' : ''
                          }`}
                          style={{
                            backgroundColor: getCellFill(val, flow.peakVal),
                            opacity: isHourBrushed && !inWin ? 0.25 : 1,
                          }}
                          onMouseEnter={() => setHoverInfo({ flow, hour: hr })}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-baseline justify-end gap-1.5 text-[10.5px] tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {(isHourBrushed ? flow.windowTrips : flow.totalTrips).toLocaleString()}
                    </span>
                    <span
                      className={`w-[30px] text-right font-semibold ${deltaColorClass(
                        flow.wetChangePct
                      )}`}
                    >
                      {formatSignedPct(flow.wetChangePct) ?? '—'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-3.5 py-1.5 text-[11px] text-slate-600">
        {activeInfo ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 tabular-nums">
            <span className="truncate font-semibold text-slate-900">
              {activeInfo.flow.origin.name} &rarr; {activeInfo.flow.dest.name}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {activeInfo.hour !== null ? (
                <span>
                  <strong>{formatHourRange(activeInfo.hour, activeInfo.hour)}:</strong>{' '}
                  {activeInfo.flow.hourlyTrips[activeInfo.hour]} trips
                </span>
              ) : (
                <span>
                  Peak <strong>{String(activeInfo.flow.peakHour).padStart(2, '0')}h</strong> (
                  {activeInfo.flow.peakVal})
                </span>
              )}
              <span className="text-slate-400">&middot;</span>
              <span>
                Dry {formatRate(activeInfo.flow.dryRate)}/hr · Wet{' '}
                {formatRate(activeInfo.flow.wetRate)}/hr
              </span>
              {!hoverInfo && selectedRoute && (
                <button
                  type="button"
                  className="cursor-pointer rounded-[3px] border border-slate-300 bg-white px-1.5 py-0 text-[10px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  onClick={onOpenOverview}
                >
                  Details &rarr;
                </button>
              )}
            </span>
          </div>
        ) : (
          <span className="text-slate-500">
            Hover a route to trace it on the map and inspect hourly counts
          </span>
        )}
      </div>
    </section>
  );
}
