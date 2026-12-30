const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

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

export function formatHourRange(startHour, endHour) {
  return `${String(startHour).padStart(2, '0')}:00–${String(endHour).padStart(2, '0')}:59`;
}

export function createDefaultFilters(meta) {
  return {
    startDateIdx: 0,
    endDateIdx: meta.dates.length - 1,
    startHour: 0,
    endHour: 23,
    tempMin: Math.floor(meta.tempBounds[0]),
    tempMax: Math.ceil(meta.tempBounds[1]),
    dayType: 'all',
    season: 'all',
    precipMode: 'all',
    precipThreshold: meta.rainThresholdMm,
    selectedStationIdx: null,
    selectedDestIdx: null,
  };
}

export function isDefaultFilters(filters, meta) {
  const defaults = createDefaultFilters(meta);
  return Object.keys(defaults).every((key) => filters[key] === defaults[key]);
}

function matchesWeatherAndCalendar(hour, filters) {
  if (!hour.active) return false;
  if (hour.temp < filters.tempMin || hour.temp > filters.tempMax) return false;
  if (filters.dayType === 'weekday' && hour.isWeekend) return false;
  if (filters.dayType === 'weekend' && !hour.isWeekend) return false;
  if (filters.season !== 'all' && hour.season !== filters.season) return false;
  return true;
}

function matchesPrecipMode(isWet, precipMode) {
  if (precipMode === 'dry') return !isWet;
  if (precipMode === 'wet') return isWet;
  return true;
}

function calcPercentChange(dryRate, wetRate) {
  if (dryRate === null || dryRate <= 0 || wetRate === null) return null;
  return ((wetRate - dryRate) / dryRate) * 100;
}

function buildPeriodSeries(labels, dryTrips, wetTrips, dryHours, wetHours) {
  return labels.map((label, i) => {
    const dryAvg = dryHours[i] > 0 ? dryTrips[i] / dryHours[i] : null;
    const wetAvg = wetHours[i] > 0 ? wetTrips[i] / wetHours[i] : null;
    const totalHours = dryHours[i] + wetHours[i];
    const allAvg = totalHours > 0 ? (dryTrips[i] + wetTrips[i]) / totalHours : null;
    return {
      label,
      dryHours: dryHours[i],
      wetHours: wetHours[i],
      dryAvg,
      wetAvg,
      allAvg,
      changePct: calcPercentChange(dryAvg, wetAvg),
    };
  });
}

function buildFlowStats({
  destIdx,
  origin,
  dest,
  acc,
  originDepartures,
  weather,
  totalCrossDryHours,
  totalCrossWetHours,
}) {
  const dryTrips = weather?.dryTrips ?? 0;
  const wetTrips = weather?.wetTrips ?? 0;
  const dryRate = totalCrossDryHours > 0 ? dryTrips / totalCrossDryHours : null;
  const wetRate = totalCrossWetHours > 0 ? wetTrips / totalCrossWetHours : null;
  const trips = acc?.trips ?? 0;

  return {
    destIdx,
    origin,
    dest,
    trips,
    sharePct: originDepartures > 0 ? (trips / originDepartures) * 100 : 0,
    avgDurationMin: trips > 0 ? acc.durationSum / trips / 60 : 0,
    avgDistanceKm: trips > 0 ? acc.distanceSum / trips / 1000 : 0,
    dryTrips,
    wetTrips,
    dryRate,
    wetRate,
    wetChangePct: calcPercentChange(dryRate, wetRate),
  };
}

// Build hour filter flags once:
// - timelineHourFlags:    non-date filters + hour range + precipMode (daily timeline)
// - hourlyCrossHourFlags: date + weather + calendar, ignoring hour range & precipMode (24h chart)
// - crossHourFlags:       date + weather + calendar + hour range, ignoring precipMode (KPIs, weekday/month)
// - mapHourFlags:         all filters including hour range & precipMode (map and totals)
function classifyHours(hours, dates, filters) {
  const numHours = hours.length;
  const threshold = filters.precipThreshold;
  const timelineHourFlags = new Array(numHours).fill(false);
  const hourlyCrossHourFlags = new Array(numHours).fill(false);
  const crossHourFlags = new Array(numHours).fill(false);
  const mapHourFlags = new Array(numHours).fill(false);
  const wetHourFlags = new Array(numHours).fill(false);

  const dailyMeta = dates.map((dateStr, dateIdx) => {
    const date = new Date(`${dateStr}T12:00:00`);
    return {
      dateIdx,
      dateStr,
      date,
      weekday: (date.getDay() + 6) % 7,
      month: date.getMonth(),
      active: false,
      inRange: dateIdx >= filters.startDateIdx && dateIdx <= filters.endDateIdx,
      trips: 0,
      tempSum: 0,
      hourCount: 0,
      totalPrecip: 0,
      wetHours: 0,
    };
  });

  const dryHoursByHour = new Array(24).fill(0);
  const wetHoursByHour = new Array(24).fill(0);
  const dryHoursByWeekday = new Array(7).fill(0);
  const wetHoursByWeekday = new Array(7).fill(0);
  const dryHoursByMonth = new Array(12).fill(0);
  const wetHoursByMonth = new Array(12).fill(0);

  let totalCrossDryHours = 0;
  let totalCrossWetHours = 0;
  let mapHourCount = 0;
  let mapTempSum = 0;
  const activeMapDays = new Set();

  for (let i = 0; i < numHours; i++) {
    const h = hours[i];
    const isWet = h.precip >= threshold;
    wetHourFlags[i] = isWet;

    const day = dailyMeta[h.dateIdx];
    if (h.active) day.active = true;
    day.tempSum += h.temp;
    day.hourCount += 1;
    day.totalPrecip += h.precip;
    if (isWet) day.wetHours += 1;

    if (!matchesWeatherAndCalendar(h, filters)) continue;

    const inHourRange = h.hour >= filters.startHour && h.hour <= filters.endHour;
    const passesPrecip = matchesPrecipMode(isWet, filters.precipMode);
    if (passesPrecip && inHourRange) {
      timelineHourFlags[i] = true;
    }

    if (day.inRange) {
      hourlyCrossHourFlags[i] = true;
      if (isWet) wetHoursByHour[h.hour] += 1;
      else dryHoursByHour[h.hour] += 1;

      if (inHourRange) {
        crossHourFlags[i] = true;
        if (isWet) {
          wetHoursByWeekday[day.weekday] += 1;
          wetHoursByMonth[day.month] += 1;
          totalCrossWetHours += 1;
        } else {
          dryHoursByWeekday[day.weekday] += 1;
          dryHoursByMonth[day.month] += 1;
          totalCrossDryHours += 1;
        }

        if (passesPrecip) {
          mapHourFlags[i] = true;
          mapHourCount += 1;
          mapTempSum += h.temp;
          activeMapDays.add(h.dateIdx);
        }
      }
    }
  }

  return {
    timelineHourFlags,
    hourlyCrossHourFlags,
    crossHourFlags,
    mapHourFlags,
    wetHourFlags,
    dailyMeta,
    dryHoursByHour,
    wetHoursByHour,
    dryHoursByWeekday,
    wetHoursByWeekday,
    dryHoursByMonth,
    wetHoursByMonth,
    totalCrossDryHours,
    totalCrossWetHours,
    activeDaysCount: activeMapDays.size,
    meanTemp: mapHourCount > 0 ? mapTempSum / mapHourCount : null,
  };
}

export function computeDashboardAggregations(data, filters) {
  const { meta, stations, hours, trips } = data;
  const { selectedStationIdx, selectedDestIdx, startHour, endHour } = filters;
  const hasRouteSelection = selectedStationIdx !== null && selectedDestIdx !== null;

  const hourState = classifyHours(hours, meta.dates, filters);
  const {
    timelineHourFlags,
    hourlyCrossHourFlags,
    crossHourFlags,
    mapHourFlags,
    wetHourFlags,
    dailyMeta,
    dryHoursByHour,
    wetHoursByHour,
    dryHoursByWeekday,
    wetHoursByWeekday,
    dryHoursByMonth,
    wetHoursByMonth,
    totalCrossDryHours,
    totalCrossWetHours,
  } = hourState;

  const stationAcc = stations.map(() => ({
    departures: 0,
    arrivals: 0,
    dryTrips: 0,
    wetTrips: 0,
    durationSum: 0,
    distanceSum: 0,
  }));

  const dryTripsByHour = new Array(24).fill(0);
  const wetTripsByHour = new Array(24).fill(0);
  const dryTripsByWeekday = new Array(7).fill(0);
  const wetTripsByWeekday = new Array(7).fill(0);
  const dryTripsByMonth = new Array(12).fill(0);
  const wetTripsByMonth = new Array(12).fill(0);

  const numStations = stations.length;
  const destFlows = new Map();
  const destWeather = new Map();
  const cityPairAcc = new Map();
  let selectedUnmappedDest = 0;
  let reverseRouteTrips = 0;

  let totalMapTrips = 0;
  let totalMapStationStartTrips = 0;
  let totalCrossDryTrips = 0;
  let totalCrossWetTrips = 0;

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

    if (hourlyCrossHourFlags[hIdx] && matchesScope) {
      const hr = hours[hIdx].hour;
      if (wetHourFlags[hIdx]) wetTripsByHour[hr] += 1;
      else dryTripsByHour[hr] += 1;
    }

    if (crossHourFlags[hIdx]) {
      const h = hours[hIdx];
      const isWet = wetHourFlags[hIdx];

      if (startIdx !== null) {
        if (isWet) stationAcc[startIdx].wetTrips += 1;
        else stationAcc[startIdx].dryTrips += 1;
      }

      if (selectedStationIdx !== null && startIdx === selectedStationIdx && endIdx !== null) {
        const w = destWeather.get(endIdx) || { dryTrips: 0, wetTrips: 0 };
        if (isWet) w.wetTrips += 1;
        else w.dryTrips += 1;
        destWeather.set(endIdx, w);
      }

      if (matchesScope) {
        const day = dailyMeta[h.dateIdx];
        if (isWet) {
          wetTripsByWeekday[day.weekday] += 1;
          wetTripsByMonth[day.month] += 1;
          totalCrossWetTrips += 1;
        } else {
          dryTripsByWeekday[day.weekday] += 1;
          dryTripsByMonth[day.month] += 1;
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

      if (startIdx !== null && endIdx !== null && startIdx !== endIdx) {
        const pairKey = startIdx * numStations + endIdx;
        let pair = cityPairAcc.get(pairKey);
        if (!pair) {
          pair = { originIdx: startIdx, destIdx: endIdx, trips: 0, durationSum: 0, distanceSum: 0 };
          cityPairAcc.set(pairKey, pair);
        }
        pair.trips += 1;
        pair.durationSum += trip.duration;
        pair.distanceSum += trip.distance;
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
    const wetRate = totalCrossWetHours > 0 ? acc.wetTrips / totalCrossWetHours : null;

    return {
      ...st,
      idx,
      departures: acc.departures,
      arrivals: acc.arrivals,
      netFlow: acc.arrivals - acc.departures,
      sharePct: totalMapStationStartTrips > 0 ? (acc.departures / totalMapStationStartTrips) * 100 : 0,
      avgDurationMin: acc.departures > 0 ? acc.durationSum / acc.departures / 60 : 0,
      avgDistanceKm: acc.departures > 0 ? acc.distanceSum / acc.departures / 1000 : 0,
      wetChangePct: calcPercentChange(dryRate, wetRate),
    };
  });

  const rankedStations = [...stationStats].sort((a, b) => b.departures - a.departures);
  rankedStations.forEach((st, i) => {
    st.rank = i + 1;
  });

  const originDepartures =
    selectedStationIdx !== null ? stationAcc[selectedStationIdx].departures : 0;

  const selectedFlows = Array.from(destFlows.entries())
    .map(([destIdx, acc]) =>
      buildFlowStats({
        destIdx,
        origin: stations[selectedStationIdx],
        dest: stations[destIdx],
        acc,
        originDepartures,
        weather: destWeather.get(destIdx),
        totalCrossDryHours,
        totalCrossWetHours,
      })
    )
    .sort((a, b) => b.trips - a.trips);

  let selectedRoute = null;
  if (hasRouteSelection) {
    const found = selectedFlows.find((f) => f.destIdx === selectedDestIdx);
    const baseRoute =
      found ||
      buildFlowStats({
        destIdx: selectedDestIdx,
        origin: stations[selectedStationIdx],
        dest: stations[selectedDestIdx],
        acc: null,
        originDepartures,
        weather: destWeather.get(selectedDestIdx),
        totalCrossDryHours,
        totalCrossWetHours,
      });
    selectedRoute = { ...baseRoute, reverseTrips: reverseRouteTrips };
  }

  const cityFlows = Array.from(cityPairAcc.values())
    .map((p) => {
      const rev = cityPairAcc.get(p.destIdx * numStations + p.originIdx);
      return {
        key: `${p.originIdx}-${p.destIdx}`,
        originIdx: p.originIdx,
        destIdx: p.destIdx,
        origin: stations[p.originIdx],
        dest: stations[p.destIdx],
        trips: p.trips,
        reverseTrips: rev ? rev.trips : 0,
        avgDurationMin: p.trips > 0 ? p.durationSum / p.trips / 60 : 0,
        avgDistanceKm: p.trips > 0 ? p.distanceSum / p.trips / 1000 : 0,
      };
    })
    .sort((a, b) => b.trips - a.trips);

  const hourlySeries = Array.from({ length: 24 }, (_, hour) => {
    const dryHours = dryHoursByHour[hour];
    const wetHours = wetHoursByHour[hour];
    const dryAvg = dryHours > 0 ? dryTripsByHour[hour] / dryHours : null;
    const wetAvg = wetHours > 0 ? wetTripsByHour[hour] / wetHours : null;
    const totalHours = dryHours + wetHours;
    const allAvg =
      totalHours > 0 ? (dryTripsByHour[hour] + wetTripsByHour[hour]) / totalHours : null;

    return {
      hour,
      inRange: hour >= startHour && hour <= endHour,
      dryHours,
      wetHours,
      dryAvg,
      wetAvg,
      allAvg,
      changePct: calcPercentChange(dryAvg, wetAvg),
    };
  });

  const weekdaySeries = buildPeriodSeries(
    WEEKDAY_LABELS,
    dryTripsByWeekday,
    wetTripsByWeekday,
    dryHoursByWeekday,
    wetHoursByWeekday
  );

  const monthSeries = buildPeriodSeries(
    MONTH_LABELS,
    dryTripsByMonth,
    wetTripsByMonth,
    dryHoursByMonth,
    wetHoursByMonth
  );

  const dailySeries = dailyMeta.map((day) => ({
    ...day,
    meanTemp: day.hourCount > 0 ? day.tempSum / day.hourCount : null,
  }));

  const dryAvgHr = totalCrossDryHours > 0 ? totalCrossDryTrips / totalCrossDryHours : null;
  const wetAvgHr = totalCrossWetHours > 0 ? totalCrossWetTrips / totalCrossWetHours : null;
  const totalCrossHours = totalCrossDryHours + totalCrossWetHours;
  const allAvgHr =
    totalCrossHours > 0 ? (totalCrossDryTrips + totalCrossWetTrips) / totalCrossHours : null;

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
    cityFlows,
    hourlySeries,
    weekdaySeries,
    monthSeries,
    dailySeries,
    kpis: {
      displayedTrips,
      activeDaysCount: hourState.activeDaysCount,
      meanTemp: hourState.meanTemp,
      allAvgHr,
      dryAvgHr,
      wetAvgHr,
      overallWetChangePct: calcPercentChange(dryAvgHr, wetAvgHr),
    },
  };
}

// Compute 24-hour OD route profiles for the Temporal Flows view (only called when tab is open)
export function computeTemporalFlows(data, filters) {
  const { stations, hours, trips } = data;
  const {
    startDateIdx,
    endDateIdx,
    startHour,
    endHour,
    precipMode,
    precipThreshold,
    selectedStationIdx,
    selectedDestIdx,
  } = filters;
  const filterByStation = selectedStationIdx !== null && selectedDestIdx === null;

  const numHours = hours.length;
  const inScopeCross = new Uint8Array(numHours);
  const inScopeFlow = new Uint8Array(numHours);
  const isWetHour = new Uint8Array(numHours);
  let totalDryHours = 0;
  let totalWetHours = 0;

  for (let i = 0; i < numHours; i++) {
    const h = hours[i];
    if (h.dateIdx < startDateIdx || h.dateIdx > endDateIdx) continue;
    if (!matchesWeatherAndCalendar(h, filters)) continue;

    const isWet = h.precip >= precipThreshold;
    inScopeCross[i] = 1;
    if (isWet) {
      isWetHour[i] = 1;
      totalWetHours += 1;
    } else {
      totalDryHours += 1;
    }

    if (matchesPrecipMode(isWet, precipMode)) {
      inScopeFlow[i] = 1;
    }
  }

  const numStations = stations.length;
  const pairAcc = new Map();

  for (const trip of trips) {
    const hIdx = trip.hourIdx;
    if (!inScopeCross[hIdx]) continue;
    const s = trip.startIdx;
    const e = trip.endIdx;
    if (s === null || e === null || s === e) continue;
    if (filterByStation && s !== selectedStationIdx && e !== selectedStationIdx) {
      continue;
    }

    const key = s * numStations + e;
    let entry = pairAcc.get(key);
    if (!entry) {
      entry = {
        originIdx: s,
        destIdx: e,
        hourlyTrips: new Array(24).fill(0),
        totalTrips: 0,
        windowTrips: 0,
        dryTrips: 0,
        wetTrips: 0,
      };
      pairAcc.set(key, entry);
    }

    if (isWetHour[hIdx]) entry.wetTrips += 1;
    else entry.dryTrips += 1;

    if (inScopeFlow[hIdx]) {
      const hr = hours[hIdx].hour;
      entry.hourlyTrips[hr] += 1;
      entry.totalTrips += 1;
      if (hr >= startHour && hr <= endHour) entry.windowTrips += 1;
    }
  }

  return Array.from(pairAcc.values())
    .filter((entry) => entry.totalTrips > 0)
    .map((entry) => {
      let peakHour = 0;
      let peakVal = -1;
      let weightedSum = 0;

      for (let hr = 0; hr < 24; hr++) {
        const v = entry.hourlyTrips[hr];
        if (v > peakVal) {
          peakVal = v;
          peakHour = hr;
        }
        weightedSum += hr * v;
      }

      const dryRate = totalDryHours > 0 ? entry.dryTrips / totalDryHours : null;
      const wetRate = totalWetHours > 0 ? entry.wetTrips / totalWetHours : null;

      return {
        key: `${entry.originIdx}-${entry.destIdx}`,
        originIdx: entry.originIdx,
        destIdx: entry.destIdx,
        origin: stations[entry.originIdx],
        dest: stations[entry.destIdx],
        hourlyTrips: entry.hourlyTrips,
        totalTrips: entry.totalTrips,
        windowTrips: entry.windowTrips,
        peakHour,
        peakVal,
        meanHour: weightedSum / entry.totalTrips,
        dryRate,
        wetRate,
        wetChangePct: calcPercentChange(dryRate, wetRate),
      };
    })
    .sort((a, b) => b.totalTrips - a.totalTrips);
}
