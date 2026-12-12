export const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

export function formatRate(v) {
  if (v === null || Number.isNaN(v)) return '—';
  if (v >= 10) return v.toFixed(1);
  if (v >= 0.1 || v === 0) return v.toFixed(2);
  return v.toFixed(3);
}

export function formatSignedPct(v) {
  if (v === null || Number.isNaN(v)) return null;
  return `${v >= 0 ? '+' : ''}${v.toFixed(0)}%`;
}

export function createDefaultFilters(meta) {
  return {
    startDateIdx: 0,
    endDateIdx: meta.dates.length - 1,
    tempMin: Math.floor(meta.tempBounds[0]),
    tempMax: Math.ceil(meta.tempBounds[1]),
    dayType: 'all',
    season: 'all',
    rainfall: 'all',
    selectedStationIdx: null,
    selectedDestIdx: null,
  };
}

export function isDefaultFilters(filters, meta) {
  return (
    filters.startDateIdx === 0 &&
    filters.endDateIdx === meta.dates.length - 1 &&
    filters.tempMin === Math.floor(meta.tempBounds[0]) &&
    filters.tempMax === Math.ceil(meta.tempBounds[1]) &&
    filters.dayType === 'all' &&
    filters.season === 'all' &&
    filters.rainfall === 'all' &&
    filters.selectedStationIdx === null &&
    filters.selectedDestIdx === null
  );
}

function matchesWeatherAndCalendar(hour, filters) {
  if (!hour.active) return false;
  if (hour.temp < filters.tempMin || hour.temp > filters.tempMax) return false;
  if (filters.dayType === 'weekday' && hour.isWeekend) return false;
  if (filters.dayType === 'weekend' && !hour.isWeekend) return false;
  if (filters.season !== 'all' && hour.season !== filters.season) return false;
  return true;
}

function matchesRainfall(hour, rainfall) {
  if (rainfall === 'dry') return !hour.isRainy;
  if (rainfall === 'rainy') return hour.isRainy;
  return true;
}

function calcPercentChange(dryRate, rainyRate) {
  if (dryRate === null || dryRate <= 0 || rainyRate === null) return null;
  return ((rainyRate - dryRate) / dryRate) * 100;
}

// Build hour filter flags once:
// - timelineHourFlags: non-date filters + rainfall (full timeline)
// - crossHourFlags:    date + weather + calendar, ignoring rainfall (dry vs. rainy chart)
// - mapHourFlags:      all filters including rainfall (map and totals)
function classifyHours(hours, dates, filters) {
  const numHours = hours.length;
  const timelineHourFlags = new Array(numHours).fill(false);
  const crossHourFlags = new Array(numHours).fill(false);
  const mapHourFlags = new Array(numHours).fill(false);

  const dailyMeta = dates.map((dateStr, dateIdx) => ({
    dateIdx,
    dateStr,
    date: new Date(`${dateStr}T12:00:00`),
    active: false,
    inRange: dateIdx >= filters.startDateIdx && dateIdx <= filters.endDateIdx,
    trips: 0,
    tempSum: 0,
    hourCount: 0,
    totalPrecip: 0,
    rainyHours: 0,
  }));

  const dryHoursByHour = new Array(24).fill(0);
  const rainyHoursByHour = new Array(24).fill(0);

  let totalCrossDryHours = 0;
  let totalCrossRainyHours = 0;
  let mapHourCount = 0;
  let mapTempSum = 0;
  const activeMapDays = new Set();

  for (let i = 0; i < numHours; i++) {
    const h = hours[i];
    const day = dailyMeta[h.dateIdx];

    if (h.active) day.active = true;
    day.tempSum += h.temp;
    day.hourCount += 1;
    day.totalPrecip += h.precip;
    if (h.isRainy) day.rainyHours += 1;

    if (!matchesWeatherAndCalendar(h, filters)) continue;

    const passesRain = matchesRainfall(h, filters.rainfall);
    if (passesRain) {
      timelineHourFlags[i] = true;
    }

    if (day.inRange) {
      crossHourFlags[i] = true;
      if (h.isRainy) {
        rainyHoursByHour[h.hour] += 1;
        totalCrossRainyHours += 1;
      } else {
        dryHoursByHour[h.hour] += 1;
        totalCrossDryHours += 1;
      }

      if (passesRain) {
        mapHourFlags[i] = true;
        mapHourCount += 1;
        mapTempSum += h.temp;
        activeMapDays.add(h.dateIdx);
      }
    }
  }

  return {
    timelineHourFlags,
    crossHourFlags,
    mapHourFlags,
    dailyMeta,
    dryHoursByHour,
    rainyHoursByHour,
    totalCrossDryHours,
    totalCrossRainyHours,
    activeDaysCount: activeMapDays.size,
    meanTemp: mapHourCount > 0 ? mapTempSum / mapHourCount : null,
  };
}

export function computeDashboardAggregations(data, filters) {
  const { meta, stations, hours, trips } = data;
  const { selectedStationIdx, selectedDestIdx } = filters;
  const hasRouteSelection = selectedStationIdx !== null && selectedDestIdx !== null;

  const hourState = classifyHours(hours, meta.dates, filters);
  const {
    timelineHourFlags,
    crossHourFlags,
    mapHourFlags,
    dailyMeta,
    dryHoursByHour,
    rainyHoursByHour,
    totalCrossDryHours,
    totalCrossRainyHours,
  } = hourState;

  const stationAcc = stations.map(() => ({
    departures: 0,
    arrivals: 0,
    dryTrips: 0,
    rainyTrips: 0,
    durationSum: 0,
    distanceSum: 0,
  }));

  const dryTripsByHour = new Array(24).fill(0);
  const rainyTripsByHour = new Array(24).fill(0);

  const destFlows = new Map();
  const destWeather = new Map();
  let selectedUnmappedDest = 0;
  let reverseRouteTrips = 0;

  let totalMapTrips = 0;
  let totalMapStationStartTrips = 0;
  let totalCrossDryTrips = 0;
  let totalCrossRainyTrips = 0;

  for (const trip of trips) {
    const hIdx = trip.hourIdx;
    const startIdx = trip.startIdx;
    const endIdx = trip.endIdx;
    const matchesScope =
      selectedStationIdx === null ||
      (startIdx === selectedStationIdx &&
        (!hasRouteSelection || endIdx === selectedDestIdx));

    if (timelineHourFlags[hIdx] && matchesScope) {
      dailyMeta[hours[hIdx].dateIdx].trips += 1;
    }

    if (crossHourFlags[hIdx]) {
      const h = hours[hIdx];

      if (startIdx !== null) {
        if (h.isRainy) stationAcc[startIdx].rainyTrips += 1;
        else stationAcc[startIdx].dryTrips += 1;
      }

      if (selectedStationIdx !== null && startIdx === selectedStationIdx && endIdx !== null) {
        const w = destWeather.get(endIdx) || { dryTrips: 0, rainyTrips: 0 };
        if (h.isRainy) w.rainyTrips += 1;
        else w.dryTrips += 1;
        destWeather.set(endIdx, w);
      }

      if (matchesScope) {
        if (h.isRainy) {
          rainyTripsByHour[h.hour] += 1;
          totalCrossRainyTrips += 1;
        } else {
          dryTripsByHour[h.hour] += 1;
          totalCrossDryTrips += 1;
        }
      }
    }

    if (mapHourFlags[hIdx]) {
      totalMapTrips += 1;

      if (startIdx !== null) {
        totalMapStationStartTrips += 1;
        const st = stationAcc[startIdx];
        st.departures += 1;
        st.durationSum += trip.duration;
        st.distanceSum += trip.distance;
      }

      if (endIdx !== null) {
        stationAcc[endIdx].arrivals += 1;
      }

      if (selectedStationIdx !== null && startIdx === selectedStationIdx) {
        if (endIdx !== null) {
          const existing = destFlows.get(endIdx) || {
            trips: 0,
            durationSum: 0,
            distanceSum: 0,
          };
          existing.trips += 1;
          existing.durationSum += trip.duration;
          existing.distanceSum += trip.distance;
          destFlows.set(endIdx, existing);
        } else {
          selectedUnmappedDest += 1;
        }
      }

      if (hasRouteSelection && startIdx === selectedDestIdx && endIdx === selectedStationIdx) {
        reverseRouteTrips += 1;
      }
    }
  }

  const stationStats = stations.map((st, idx) => {
    const acc = stationAcc[idx];
    const dryRate = totalCrossDryHours > 0 ? acc.dryTrips / totalCrossDryHours : null;
    const rainyRate = totalCrossRainyHours > 0 ? acc.rainyTrips / totalCrossRainyHours : null;

    return {
      ...st,
      idx,
      departures: acc.departures,
      arrivals: acc.arrivals,
      sharePct: totalMapStationStartTrips > 0 ? (acc.departures / totalMapStationStartTrips) * 100 : 0,
      avgDurationMin: acc.departures > 0 ? acc.durationSum / acc.departures / 60 : 0,
      avgDistanceKm: acc.departures > 0 ? acc.distanceSum / acc.departures / 1000 : 0,
      rainChangePct: calcPercentChange(dryRate, rainyRate),
    };
  });

  const rankedStations = [...stationStats].sort((a, b) => b.departures - a.departures);
  rankedStations.forEach((st, i) => {
    st.rank = i + 1;
  });

  const originDepartures =
    selectedStationIdx !== null ? stationAcc[selectedStationIdx].departures : 0;

  const selectedFlows = Array.from(destFlows.entries())
    .map(([destIdx, acc]) => {
      const w = destWeather.get(destIdx) || { dryTrips: 0, rainyTrips: 0 };
      const dryRate = totalCrossDryHours > 0 ? w.dryTrips / totalCrossDryHours : null;
      const rainyRate = totalCrossRainyHours > 0 ? w.rainyTrips / totalCrossRainyHours : null;
      return {
        destIdx,
        origin: stations[selectedStationIdx],
        dest: stations[destIdx],
        trips: acc.trips,
        sharePct: originDepartures > 0 ? (acc.trips / originDepartures) * 100 : 0,
        avgDurationMin: acc.durationSum / acc.trips / 60,
        avgDistanceKm: acc.distanceSum / acc.trips / 1000,
        dryTrips: w.dryTrips,
        rainyTrips: w.rainyTrips,
        dryRate,
        rainyRate,
        rainChangePct: calcPercentChange(dryRate, rainyRate),
      };
    })
    .sort((a, b) => b.trips - a.trips);

  let selectedRoute = null;
  if (hasRouteSelection) {
    const found = selectedFlows.find((f) => f.destIdx === selectedDestIdx);
    if (found) {
      selectedRoute = { ...found, reverseTrips: reverseRouteTrips };
    } else {
      const w = destWeather.get(selectedDestIdx) || { dryTrips: 0, rainyTrips: 0 };
      const dryRate = totalCrossDryHours > 0 ? w.dryTrips / totalCrossDryHours : null;
      const rainyRate = totalCrossRainyHours > 0 ? w.rainyTrips / totalCrossRainyHours : null;
      selectedRoute = {
        destIdx: selectedDestIdx,
        origin: stations[selectedStationIdx],
        dest: stations[selectedDestIdx],
        trips: 0,
        sharePct: 0,
        avgDurationMin: 0,
        avgDistanceKm: 0,
        dryTrips: w.dryTrips,
        rainyTrips: w.rainyTrips,
        dryRate,
        rainyRate,
        rainChangePct: calcPercentChange(dryRate, rainyRate),
        reverseTrips: reverseRouteTrips,
      };
    }
  }

  const hourlySeries = Array.from({ length: 24 }, (_, hour) => {
    const dryHours = dryHoursByHour[hour];
    const rainyHours = rainyHoursByHour[hour];
    const dryTrips = dryTripsByHour[hour];
    const rainyTrips = rainyTripsByHour[hour];
    const dryAvg = dryHours > 0 ? dryTrips / dryHours : null;
    const rainyAvg = rainyHours > 0 ? rainyTrips / rainyHours : null;

    return {
      hour,
      dryHours,
      rainyHours,
      dryTrips,
      rainyTrips,
      dryAvg,
      rainyAvg,
      changePct: calcPercentChange(dryAvg, rainyAvg),
    };
  });

  const dailySeries = dailyMeta.map((day) => ({
    ...day,
    meanTemp: day.hourCount > 0 ? day.tempSum / day.hourCount : null,
  }));

  const dryAvgHr = totalCrossDryHours > 0 ? totalCrossDryTrips / totalCrossDryHours : null;
  const rainyAvgHr = totalCrossRainyHours > 0 ? totalCrossRainyTrips / totalCrossRainyHours : null;

  const displayedTrips = hasRouteSelection
    ? selectedRoute.trips
    : selectedStationIdx !== null
      ? originDepartures
      : totalMapTrips;

  return {
    stationStats,
    rankedStations,
    selectedFlows,
    selectedRoute,
    selectedUnmappedDest,
    hourlySeries,
    dailySeries,
    kpis: {
      displayedTrips,
      activeDaysCount: hourState.activeDaysCount,
      meanTemp: hourState.meanTemp,
      dryAvgHr,
      rainyAvgHr,
      overallRainChangePct: calcPercentChange(dryAvgHr, rainyAvgHr),
    },
  };
}
