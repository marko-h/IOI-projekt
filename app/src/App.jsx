import { useCallback, useEffect, useMemo, useState } from 'react';
import { useBikeData } from './hooks/useBikeData';
import {
  computeDashboardAggregations,
  computeTemporalFlows,
  createDefaultFilters,
  isDefaultFilters,
} from './utils/aggregations';
import SummaryStats from './components/SummaryStats';
import FilterBar from './components/FilterBar';
import StationMap from './components/StationMap';
import HourlyWeatherChart from './components/HourlyWeatherChart';
import StationDetailCard from './components/StationDetailCard';
import TemporalFlowsPanel from './components/TemporalFlowsPanel';
import DailyChart from './components/DailyChart';

export default function App() {
  const { data, loading, error } = useBikeData();
  const [filters, setFilters] = useState(null);
  const [hoveredDestIdx, setHoveredDestIdx] = useState(null);
  const [hoveredFlowPair, setHoveredFlowPair] = useState(null);
  const [rightTab, setRightTab] = useState('overview');

  useEffect(() => {
    if (data && !filters) {
      setFilters(createDefaultFilters(data.meta));
    }
  }, [data, filters]);

  const handleFilterChange = useCallback((patch) => {
    setFilters((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const handleReset = useCallback(() => {
    if (data) {
      setFilters(createDefaultFilters(data.meta));
      setHoveredDestIdx(null);
      setHoveredFlowPair(null);
    }
  }, [data]);

  const handleSelectStation = useCallback((stationIdx) => {
    setHoveredDestIdx(null);
    setHoveredFlowPair(null);
    setFilters((prev) =>
      prev
        ? { ...prev, selectedStationIdx: stationIdx, selectedDestIdx: null }
        : prev
    );
  }, []);

  const handleSelectDest = useCallback((destIdx) => {
    setHoveredDestIdx(null);
    setFilters((prev) => {
      if (!prev || prev.selectedStationIdx === null) return prev;
      const next = prev.selectedDestIdx === destIdx ? null : destIdx;
      return { ...prev, selectedDestIdx: next };
    });
  }, []);

  const handleSelectRoute = useCallback((originIdx, destIdx) => {
    setHoveredDestIdx(null);
    setHoveredFlowPair(null);
    setFilters((prev) => {
      if (!prev) return prev;
      const isSame =
        prev.selectedStationIdx === originIdx && prev.selectedDestIdx === destIdx;
      return {
        ...prev,
        selectedStationIdx: isSame ? null : originIdx,
        selectedDestIdx: isSame ? null : destIdx,
      };
    });
  }, []);

  const handleFlipRoute = useCallback(() => {
    setHoveredDestIdx(null);
    setFilters((prev) => {
      if (!prev || prev.selectedStationIdx === null || prev.selectedDestIdx === null) {
        return prev;
      }
      return {
        ...prev,
        selectedStationIdx: prev.selectedDestIdx,
        selectedDestIdx: prev.selectedStationIdx,
      };
    });
  }, []);

  const handleBrushRange = useCallback((startDateIdx, endDateIdx) => {
    setFilters((prev) =>
      prev ? { ...prev, startDateIdx, endDateIdx } : prev
    );
  }, []);

  const handleBrushHours = useCallback((startHour, endHour) => {
    setFilters((prev) =>
      prev ? { ...prev, startHour, endHour } : prev
    );
  }, []);

  const agg = useMemo(() => {
    if (!data || !filters) return null;
    return computeDashboardAggregations(data, filters);
  }, [data, filters]);

  const temporalFlows = useMemo(() => {
    if (rightTab !== 'flows' || !data || !filters) return [];
    return computeTemporalFlows(data, filters);
  }, [rightTab, data, filters]);

  if (error) {
    return (
      <div className="grid h-screen place-items-center bg-slate-100 text-sm text-red-700">
        Error loading data: {error}
      </div>
    );
  }

  if (loading || !filters || !agg) {
    return (
      <div className="grid h-screen place-items-center bg-slate-100 text-sm text-slate-600">
        Loading Ljubljana bike-sharing &amp; weather dataset&hellip;
      </div>
    );
  }

  const selectedStation =
    filters.selectedStationIdx !== null
      ? agg.stationStats[filters.selectedStationIdx]
      : null;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 antialiased lg:h-screen lg:overflow-hidden">
      <div className="mx-auto flex h-full max-w-[1680px] flex-col border-x border-slate-300 bg-white">
        <SummaryStats
          stats={agg.kpis}
          meta={data.meta}
          precipThreshold={filters.precipThreshold}
          startHour={filters.startHour}
          endHour={filters.endHour}
          selectedStation={selectedStation}
          selectedRoute={agg.selectedRoute}
        />

        <FilterBar
          meta={data.meta}
          filters={filters}
          isDefault={isDefaultFilters(filters, data.meta)}
          onChange={handleFilterChange}
          onReset={handleReset}
        />

        <main className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-slate-300 lg:grid-cols-[1.4fr_1fr] lg:divide-x lg:divide-y-0">
          <StationMap
            stationStats={agg.stationStats}
            rankedStations={agg.rankedStations}
            selectedStationIdx={filters.selectedStationIdx}
            selectedDestIdx={filters.selectedDestIdx}
            selectedFlows={agg.selectedFlows}
            cityFlows={agg.cityFlows}
            hoveredDestIdx={hoveredDestIdx}
            hoveredFlowPair={hoveredFlowPair}
            startHour={filters.startHour}
            endHour={filters.endHour}
            precipMode={filters.precipMode}
            precipThreshold={filters.precipThreshold}
            onSelectStation={handleSelectStation}
            onSelectDest={handleSelectDest}
            onSelectRoute={handleSelectRoute}
            onHoverDest={setHoveredDestIdx}
          />

          <div className="flex min-h-0 flex-col">
            <div
              className="flex shrink-0 items-center border-b border-slate-300 bg-slate-100 px-3 py-1"
              role="tablist"
              aria-label="Analysis panel view"
            >
              <div className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300 bg-white">
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === 'overview'}
                  className={`cursor-pointer px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                    rightTab === 'overview'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  onClick={() => {
                    setHoveredFlowPair(null);
                    setRightTab('overview');
                  }}
                >
                  Overview &amp; Stations
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === 'flows'}
                  className={`cursor-pointer px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                    rightTab === 'flows'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  onClick={() => setRightTab('flows')}
                >
                  Temporal Flows
                </button>
              </div>
            </div>

            {rightTab === 'overview' ? (
              <div className="flex min-h-0 flex-1 flex-col divide-y divide-slate-300">
                <HourlyWeatherChart
                  hourlySeries={agg.hourlySeries}
                  weekdaySeries={agg.weekdaySeries}
                  monthSeries={agg.monthSeries}
                  startHour={filters.startHour}
                  endHour={filters.endHour}
                  selectedStation={selectedStation}
                  selectedRoute={agg.selectedRoute}
                  precipMode={filters.precipMode}
                  precipThreshold={filters.precipThreshold}
                  onBrushHours={handleBrushHours}
                />

                <StationDetailCard
                  rankedStations={agg.rankedStations}
                  selectedStation={selectedStation}
                  selectedRoute={agg.selectedRoute}
                  selectedFlows={agg.selectedFlows}
                  selectedUnmappedDest={agg.selectedUnmappedDest}
                  hoveredDestIdx={hoveredDestIdx}
                  onSelectStation={handleSelectStation}
                  onSelectDest={handleSelectDest}
                  onFlipRoute={handleFlipRoute}
                  onHoverDest={setHoveredDestIdx}
                />
              </div>
            ) : (
              <TemporalFlowsPanel
                flows={temporalFlows}
                selectedStation={selectedStation}
                selectedRoute={agg.selectedRoute}
                startHour={filters.startHour}
                endHour={filters.endHour}
                hoveredFlowPair={hoveredFlowPair}
                onHoverFlowPair={setHoveredFlowPair}
                onSelectRoute={handleSelectRoute}
                onClearHours={() => handleBrushHours(0, 23)}
                onOpenOverview={() => setRightTab('overview')}
              />
            )}
          </div>
        </main>

        <DailyChart
          dailySeries={agg.dailySeries}
          startDateIdx={filters.startDateIdx}
          endDateIdx={filters.endDateIdx}
          startHour={filters.startHour}
          endHour={filters.endHour}
          precipMode={filters.precipMode}
          precipThreshold={filters.precipThreshold}
          selectedStation={selectedStation}
          selectedRoute={agg.selectedRoute}
          onBrushRange={handleBrushRange}
        />
      </div>
    </div>
  );
}
