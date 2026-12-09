import React from 'react';
import { ArrowRight, MapPin } from 'lucide-react';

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
        className="flex min-h-[165px] flex-[0.95] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        aria-label="Top stations ranking"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/50 px-3 py-2">
          <div className="min-w-0">
            <h2 className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
              <MapPin size={13} className="text-teal-600" />
              Top Stations
            </h2>
            <p className="truncate text-[11px] text-slate-500">
              Click a station to view its routes and update charts (badge = change in rain)
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2">
          {topStations.every((s) => s.departures === 0) ? (
            <div className="grid h-full min-h-[100px] place-items-center text-xs text-slate-500">
              No station departures match the current filters.
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {topStations.map((st, i) => {
                const widthPct = (st.departures / maxDeps) * 100;
                const delta = st.rainChangePct;
                return (
                  <div
                    key={st.id}
                    className="grid cursor-pointer grid-cols-[22px_minmax(0,1.3fr)_minmax(60px,0.9fr)_auto] items-center gap-2 rounded-md px-1.5 py-1 text-[11.5px] transition hover:bg-slate-100"
                    onClick={() => onSelectStation(st.idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') onSelectStation(st.idx);
                    }}
                  >
                    <span className="text-right text-[10.5px] font-bold text-slate-400">
                      {i + 1}
                    </span>
                    <span className="truncate font-medium text-slate-900" title={st.name}>
                      {st.name}
                    </span>
                    <div className="h-[7px] overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold tabular-nums text-slate-900">
                      {st.departures.toLocaleString()}
                      {delta !== null && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                            delta <= 0
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-green-100 text-green-700'
                          }`}
                        >
                          {delta >= 0 ? '+' : ''}
                          {delta.toFixed(0)}%
                        </span>
                      )}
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
      className="flex min-h-[165px] flex-[0.95] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      aria-label="Selected station details"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/50 px-3 py-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-[13px] font-bold text-slate-900">
            <MapPin size={13} className="text-rose-600" />
            #{selectedStation.rank} {selectedStation.name}
          </h2>
          <p className="truncate text-[11px] text-slate-500">
            {selectedStation.bikeRacks} racks &middot; {selectedFlows.length} destination stations
            {selectedUnmappedDest > 0
              ? ` · ${selectedUnmappedDest} trips without end station`
              : ''}
          </p>
        </div>
        <button
          type="button"
          className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          onClick={() => onSelectStation(null)}
        >
          All stations
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2">
        <div className="mb-2.5 grid grid-cols-4 gap-1.5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
            <div className="text-[9.5px] font-semibold uppercase text-slate-500">
              Departures
            </div>
            <div className="mt-0.5 text-[13px] font-bold text-slate-900">
              {selectedStation.departures.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
            <div className="text-[9.5px] font-semibold uppercase text-slate-500">
              Rain Change
            </div>
            <div
              className={`mt-0.5 text-[13px] font-bold ${
                delta === null
                  ? 'text-slate-400'
                  : delta <= 0
                    ? 'text-blue-700'
                    : 'text-green-700'
              }`}
            >
              {delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(0)}%` : '—'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
            <div className="text-[9.5px] font-semibold uppercase text-slate-500">
              Avg Duration
            </div>
            <div className="mt-0.5 text-[13px] font-bold text-slate-900">
              {selectedStation.departures > 0
                ? `${selectedStation.avgDurationMin.toFixed(1)}m`
                : '—'}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
            <div className="text-[9.5px] font-semibold uppercase text-slate-500">
              Avg Distance
            </div>
            <div className="mt-0.5 text-[13px] font-bold text-slate-900">
              {selectedStation.departures > 0
                ? `${selectedStation.avgDistanceKm.toFixed(2)} km`
                : '—'}
            </div>
          </div>
        </div>

        {selectedFlows.length === 0 ? (
          <div className="grid min-h-[70px] place-items-center text-xs text-slate-500">
            No station-to-station destinations under current filters.
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {selectedFlows.slice(0, 10).map((flow, i) => {
              const widthPct = (flow.trips / maxFlow) * 100;
              return (
                <div
                  key={flow.dest.id}
                  className={`grid cursor-pointer grid-cols-[22px_minmax(0,1.3fr)_minmax(60px,0.9fr)_auto] items-center gap-2 rounded-md px-1.5 py-1 text-[11.5px] transition ${
                    hoveredDestIdx === flow.destIdx
                      ? 'bg-indigo-50'
                      : 'hover:bg-slate-100'
                  }`}
                  onMouseEnter={() => onHoverDest(flow.destIdx)}
                  onMouseLeave={() => onHoverDest(null)}
                  onClick={() => onSelectStation(flow.destIdx)}
                  title="Click to select this station"
                >
                  <span className="text-right text-[10.5px] font-bold text-slate-400">
                    {i + 1}
                  </span>
                  <span className="truncate font-medium text-slate-900">
                    <ArrowRight
                      size={10}
                      className="mr-1 inline align-middle text-indigo-600"
                    />
                    {flow.dest.name}
                  </span>
                  <div className="h-[7px] overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold tabular-nums text-slate-900">
                    {flow.trips.toLocaleString()}
                    <span className="text-[10px] font-medium text-slate-500">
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
