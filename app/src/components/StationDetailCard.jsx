import React from 'react';

export default function StationDetailCard({
  rankedStations,
  selectedStation,
  selectedFlows,
  selectedUnmappedDest,
  hoveredDestIdx,
  onSelectStation,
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
                        {delta !== null
                          ? `${delta >= 0 ? '+' : ''}${delta.toFixed(0)}%`
                          : '—'}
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
  const delta = selectedStation.rainChangePct;

  return (
    <section
      className="flex min-h-[165px] flex-[0.95] flex-col overflow-hidden bg-white"
      aria-label="Selected station details"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
        <div className="min-w-0">
          <h2 className="truncate text-[12.5px] font-semibold text-slate-900">
            <span className="mr-1 tabular-nums text-rose-600">#{selectedStation.rank}</span>
            {selectedStation.name}
          </h2>
          <p className="truncate text-[11px] text-slate-500">
            {selectedStation.bikeRacks} racks &middot; {selectedFlows.length} destinations
            {selectedUnmappedDest > 0
              ? ` · ${selectedUnmappedDest} without end station`
              : ''}
          </p>
        </div>
        <button
          type="button"
          className="shrink-0 cursor-pointer rounded-[3px] border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
          onClick={() => onSelectStation(null)}
        >
          All stations
        </button>
      </div>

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
              delta === null
                ? 'text-slate-400'
                : delta <= 0
                  ? 'text-blue-600'
                  : 'text-emerald-600'
            }`}
          >
            {delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(0)}%` : '—'}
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

      <div className="flex-1 overflow-y-auto px-3.5 py-1.5">
        {selectedFlows.length === 0 ? (
          <div className="grid min-h-[70px] place-items-center text-xs text-slate-500">
            No station-to-station destinations under current filters.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {selectedFlows.slice(0, 10).map((flow, i) => {
              const widthPct = (flow.trips / maxFlow) * 100;
              return (
                <div
                  key={flow.dest.id}
                  className={`grid cursor-pointer grid-cols-[20px_minmax(0,1.35fr)_minmax(56px,0.85fr)_auto] items-center gap-2 px-1 py-1 text-[11.5px] transition-colors ${
                    hoveredDestIdx === flow.destIdx
                      ? 'bg-indigo-50'
                      : 'hover:bg-slate-100'
                  }`}
                  onMouseEnter={() => onHoverDest(flow.destIdx)}
                  onMouseLeave={() => onHoverDest(null)}
                  onClick={() => onSelectStation(flow.destIdx)}
                  title="Click to select this station"
                >
                  <span className="text-right text-[10.5px] font-medium tabular-nums text-slate-400">
                    {i + 1}
                  </span>
                  <span className="truncate font-medium text-slate-900">
                    <span className="mr-1 text-indigo-600">&rarr;</span>
                    {flow.dest.name}
                  </span>
                  <div className="h-[6px] bg-slate-100">
                    <div
                      className="h-full bg-indigo-600"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="inline-flex items-baseline gap-1 whitespace-nowrap text-[11.5px] tabular-nums text-slate-900">
                    <span className="font-semibold">{flow.trips.toLocaleString()}</span>
                    <span className="w-[34px] text-right text-[10.5px] text-slate-500">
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
