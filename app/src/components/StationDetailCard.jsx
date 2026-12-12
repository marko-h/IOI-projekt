import React from 'react';
import { formatRate, formatSignedPct } from '../utils/aggregations';

export default function StationDetailCard({
  rankedStations,
  selectedStation,
  selectedRoute,
  selectedFlows,
  selectedUnmappedDest,
  hoveredDestIdx,
  onSelectStation,
  onSelectDest,
  onFlipRoute,
  onHoverDest,
}) {
  if (!selectedStation) {
    const topStations = rankedStations.slice(0, 12);
    const maxDeps = Math.max(1, topStations[0]?.departures || 1);

    return (
      <section
        className="flex min-h-[165px] flex-[0.95] flex-col overflow-hidden bg-white"
        aria-label="Top stations ranking"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
          <div className="min-w-0">
            <h2 className="text-[12.5px] font-semibold text-slate-900">
              Top Stations
            </h2>
            <p className="truncate text-[11px] text-slate-500">
              Click a station to view routes &amp; filter charts &middot; % = change in rain
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-1.5">
          {topStations.every((s) => s.departures === 0) ? (
            <div className="grid h-full min-h-[100px] place-items-center text-xs text-slate-500">
              No station departures match the current filters.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {topStations.map((st, i) => {
                const widthPct = (st.departures / maxDeps) * 100;
                const delta = st.rainChangePct;
                return (
                  <div
                    key={st.id}
                    className="grid cursor-pointer grid-cols-[20px_minmax(0,1.35fr)_minmax(56px,0.85fr)_auto] items-center gap-2 px-1 py-1 text-[11.5px] transition-colors hover:bg-slate-100"
                    onClick={() => onSelectStation(st.idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') onSelectStation(st.idx);
                    }}
                  >
                    <span className="text-right text-[10.5px] font-medium tabular-nums text-slate-400">
                      {i + 1}
                    </span>
                    <span className="truncate font-medium text-slate-900" title={st.name}>
                      {st.name}
                    </span>
                    <div className="h-[6px] bg-slate-100">
                      <div
                        className="h-full bg-teal-600"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="inline-flex items-baseline gap-2 whitespace-nowrap text-[11.5px] tabular-nums text-slate-900">
                      <span className="font-semibold">{st.departures.toLocaleString()}</span>
                      <span
                        className={`w-[34px] text-right text-[11px] font-semibold ${
                          delta === null
                            ? 'text-slate-400'
                            : delta <= 0
                              ? 'text-blue-600'
                              : 'text-emerald-600'
                        }`}
                      >
                        {formatSignedPct(delta) ?? '—'}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  const maxFlow = Math.max(1, selectedFlows[0]?.trips || 1);
  const stationDelta = selectedStation.rainChangePct;
  const routeDelta = selectedRoute?.rainChangePct ?? null;

  return (
    <section
      className="flex min-h-[165px] flex-[0.95] flex-col overflow-hidden bg-white"
      aria-label={selectedRoute ? 'Selected route details' : 'Selected station details'}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
        <div className="min-w-0">
          {selectedRoute ? (
            <>
              <h2 className="truncate text-[12.5px] font-semibold text-slate-900">
                <span className="text-rose-600">{selectedRoute.origin.name}</span>
                <span className="mx-1.5 text-slate-400">&rarr;</span>
                <span>{selectedRoute.dest.name}</span>
              </h2>
              <p className="truncate text-[11px] text-slate-500">
                Selected route &middot; charts and map filtered to this route
              </p>
            </>
          ) : (
            <>
              <h2 className="truncate text-[12.5px] font-semibold text-slate-900">
                <span className="mr-1 tabular-nums text-rose-600">#{selectedStation.rank}</span>
                {selectedStation.name}
              </h2>
              <p
                className="truncate text-[11px] text-slate-500"
                title={
                  selectedUnmappedDest > 0
                    ? `${selectedUnmappedDest} departures started here with no recorded end station`
                    : undefined
                }
              >
                {selectedStation.bikeRacks} racks &middot; {selectedFlows.length} destinations
                {selectedUnmappedDest > 0
                  ? ` · ${selectedUnmappedDest} without end station`
                  : ''}
              </p>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {selectedRoute ? (
            <>
              <button
                type="button"
                className="cursor-pointer rounded-[3px] border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                onClick={() => onSelectStation(selectedRoute.destIdx)}
                title={`Switch origin station to ${selectedRoute.dest.name}`}
              >
                Open dest
              </button>
              <button
                type="button"
                className="cursor-pointer rounded-[3px] border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                onClick={() => onSelectDest(null)}
              >
                All routes
              </button>
            </>
          ) : (
            <button
              type="button"
              className="cursor-pointer rounded-[3px] border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              onClick={() => onSelectStation(null)}
            >
              All stations
            </button>
          )}
        </div>
      </div>

      {selectedRoute ? (
        <div className="shrink-0 divide-y divide-slate-200 border-b border-slate-200 bg-slate-50/70">
          <dl className="grid grid-cols-4 divide-x divide-slate-200 px-3.5 py-1.5">
            <div className="pr-2">
              <dt className="text-[10px] text-slate-500">Route trips</dt>
              <dd className="text-[13px] font-bold tabular-nums text-slate-900">
                {selectedRoute.trips.toLocaleString()}
                <span className="ml-1 text-[10.5px] font-medium text-slate-500">
                  ({selectedRoute.sharePct.toFixed(0)}%)
                </span>
              </dd>
            </div>
            <div className="px-2">
              <dt className="text-[10px] text-slate-500">Rain change</dt>
              <dd
                className={`text-[13px] font-bold tabular-nums ${
                  routeDelta === null
                    ? 'text-slate-400'
                    : routeDelta <= 0
                      ? 'text-blue-600'
                      : 'text-emerald-600'
                }`}
              >
                {formatSignedPct(routeDelta) ?? '—'}
              </dd>
            </div>
            <div className="px-2">
              <dt className="text-[10px] text-slate-500">Avg duration</dt>
              <dd className="text-[13px] font-bold tabular-nums text-slate-900">
                {selectedRoute.trips > 0
                  ? `${selectedRoute.avgDurationMin.toFixed(1)}m`
                  : '—'}
              </dd>
            </div>
            <div className="pl-2">
              <dt className="text-[10px] text-slate-500">Avg distance</dt>
              <dd className="text-[13px] font-bold tabular-nums text-slate-900">
                {selectedRoute.trips > 0
                  ? `${selectedRoute.avgDistanceKm.toFixed(2)} km`
                  : '—'}
              </dd>
            </div>
          </dl>

          <dl className="grid grid-cols-3 divide-x divide-slate-200 px-3.5 py-1.5 text-[11px]">
            <div className="pr-2">
              <dt className="text-[10px] text-slate-500">Dry trips</dt>
              <dd className="font-semibold tabular-nums text-amber-700">
                {selectedRoute.dryTrips.toLocaleString()}{' '}
                <span className="font-normal text-slate-500">
                  ({formatRate(selectedRoute.dryRate)}/hr)
                </span>
              </dd>
            </div>
            <div className="px-2">
              <dt className="text-[10px] text-slate-500">Rainy trips</dt>
              <dd className="font-semibold tabular-nums text-blue-700">
                {selectedRoute.rainyTrips.toLocaleString()}{' '}
                <span className="font-normal text-slate-500">
                  ({formatRate(selectedRoute.rainyRate)}/hr)
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-1 pl-2">
              <div>
                <dt className="text-[10px] text-slate-500">Reverse (B&rarr;A)</dt>
                <dd className="font-semibold tabular-nums text-slate-900">
                  {selectedRoute.reverseTrips.toLocaleString()} trips
                </dd>
              </div>
              {selectedRoute.destIdx !== selectedStation.idx && (
                <button
                  type="button"
                  className="cursor-pointer rounded-[3px] border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  onClick={onFlipRoute}
                  title={`Inspect reverse route (${selectedRoute.dest.name} → ${selectedRoute.origin.name})`}
                >
                  Flip
                </button>
              )}
            </div>
          </dl>
        </div>
      ) : (
        <dl className="grid shrink-0 grid-cols-4 divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/70 px-3.5 py-1.5">
          <div className="pr-2">
            <dt className="text-[10px] text-slate-500">Departures</dt>
            <dd className="text-[13px] font-bold tabular-nums text-slate-900">
              {selectedStation.departures.toLocaleString()}
            </dd>
          </div>
          <div className="px-2">
            <dt className="text-[10px] text-slate-500">Rain change</dt>
            <dd
              className={`text-[13px] font-bold tabular-nums ${
                stationDelta === null
                  ? 'text-slate-400'
                  : stationDelta <= 0
                    ? 'text-blue-600'
                    : 'text-emerald-600'
              }`}
            >
              {formatSignedPct(stationDelta) ?? '—'}
            </dd>
          </div>
          <div className="px-2">
            <dt className="text-[10px] text-slate-500">Avg duration</dt>
            <dd className="text-[13px] font-bold tabular-nums text-slate-900">
              {selectedStation.departures > 0
                ? `${selectedStation.avgDurationMin.toFixed(1)}m`
                : '—'}
            </dd>
          </div>
          <div className="pl-2">
            <dt className="text-[10px] text-slate-500">Avg distance</dt>
            <dd className="text-[13px] font-bold tabular-nums text-slate-900">
              {selectedStation.departures > 0
                ? `${selectedStation.avgDistanceKm.toFixed(2)} km`
                : '—'}
            </dd>
          </div>
        </dl>
      )}

      <div className="flex-1 overflow-y-auto px-3.5 py-1.5">
        {selectedFlows.length === 0 ? (
          <div className="grid min-h-[70px] place-items-center text-xs text-slate-500">
            No station-to-station destinations under current filters.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {selectedFlows.map((flow, i) => {
              const widthPct = (flow.trips / maxFlow) * 100;
              const isSelected = selectedRoute?.destIdx === flow.destIdx;
              const isHovered = hoveredDestIdx === flow.destIdx;
              return (
                <div
                  key={flow.dest.id}
                  className={`grid cursor-pointer grid-cols-[18px_minmax(0,1.3fr)_minmax(44px,0.55fr)_auto] items-center gap-2 px-1 py-1 text-[11.5px] transition-colors ${
                    isSelected
                      ? 'bg-rose-50'
                      : isHovered
                        ? 'bg-indigo-50'
                        : 'hover:bg-slate-100'
                  }`}
                  onMouseEnter={() => onHoverDest(flow.destIdx)}
                  onMouseLeave={() => onHoverDest(null)}
                  onClick={() => onSelectDest(isSelected ? null : flow.destIdx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      onSelectDest(isSelected ? null : flow.destIdx);
                    }
                  }}
                  title="Click to inspect route stats"
                >
                  <span className="text-right text-[10.5px] font-medium tabular-nums text-slate-400">
                    {i + 1}
                  </span>
                  <span className="truncate font-medium text-slate-900" title={flow.dest.name}>
                    <span className={`mr-1 ${isSelected ? 'text-rose-600' : 'text-indigo-600'}`}>
                      &rarr;
                    </span>
                    {flow.dest.name}
                  </span>
                  <div className="h-[6px] bg-slate-100">
                    <div
                      className={`h-full ${isSelected ? 'bg-rose-600' : 'bg-indigo-600'}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="inline-flex items-baseline gap-2 whitespace-nowrap text-[11px] tabular-nums text-slate-900">
                    <span className="text-[10.5px] text-slate-500">
                      {flow.avgDurationMin.toFixed(0)}m &middot; {flow.avgDistanceKm.toFixed(1)} km
                    </span>
                    <span className="font-semibold">{flow.trips.toLocaleString()}</span>
                    <span className="w-[30px] text-right text-[10.5px] text-slate-500">
                      ({flow.sharePct.toFixed(0)}%)
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
