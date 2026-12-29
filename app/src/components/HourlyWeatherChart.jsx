import { useEffect, useRef, useState } from 'react';
import { axisBottom, axisLeft, brushX, line, max, pointer, scaleBand, scaleLinear, select } from 'd3';
import { useContainerSize } from '../hooks/useContainerSize';
import { formatHourRange, formatRate, formatSignedPct } from '../utils/aggregations';

const INITIAL_SIZE = { width: 460, height: 210 };

const PERIOD_MODES = [
  ['hour', 'Hour', 'Hourly Pattern: Dry vs. Wet'],
  ['weekday', 'Weekday', 'Days of Week Pattern: Dry vs. Wet'],
  ['month', 'Month', 'Monthly Pattern: Dry vs. Wet'],
];

function drawGroupedBars({
  g,
  series,
  y,
  innerW,
  innerH,
  margin,
  width,
  dryOpacity,
  wetOpacity,
  allOpacity,
  setHover,
}) {
  const x = scaleBand()
    .domain(series.map((d) => d.label))
    .range([0, innerW])
    .padding(0.24);

  const xSub = scaleBand()
    .domain(['all', 'dry', 'wet'])
    .range([0, x.bandwidth()])
    .padding(0.12);

  const xAxis = g.append('g').attr('transform', `translate(0,${innerH})`).call(axisBottom(x));
  xAxis.selectAll('.domain, line').attr('stroke', '#94a3b8');
  xAxis.selectAll('text').attr('fill', '#475569').attr('font-size', 10);

  const hoverBand = g
    .append('rect')
    .attr('y', 0)
    .attr('height', innerH)
    .attr('fill', '#e2e8f0')
    .attr('fill-opacity', 0.45)
    .style('pointer-events', 'none')
    .style('display', 'none');

  const groups = g
    .selectAll('.period-group')
    .data(series)
    .join('g')
    .attr('transform', (d) => `translate(${x(d.label)},0)`);

  groups
    .append('rect')
    .attr('x', xSub('all'))
    .attr('y', (d) => (d.allAvg !== null ? y(d.allAvg) : innerH))
    .attr('width', xSub.bandwidth())
    .attr('height', (d) => (d.allAvg !== null ? Math.max(0, innerH - y(d.allAvg)) : 0))
    .attr('fill', '#94a3b8')
    .attr('fill-opacity', allOpacity);

  groups
    .append('rect')
    .attr('x', xSub('dry'))
    .attr('y', (d) => (d.dryAvg !== null ? y(d.dryAvg) : innerH))
    .attr('width', xSub.bandwidth())
    .attr('height', (d) => (d.dryAvg !== null ? Math.max(0, innerH - y(d.dryAvg)) : 0))
    .attr('fill', '#d97706')
    .attr('fill-opacity', dryOpacity * 0.9);

  groups
    .append('rect')
    .attr('x', xSub('wet'))
    .attr('y', (d) => (d.wetAvg !== null ? y(d.wetAvg) : innerH))
    .attr('width', xSub.bandwidth())
    .attr('height', (d) => (d.wetAvg !== null ? Math.max(0, innerH - y(d.wetAvg)) : 0))
    .attr('fill', '#2563eb')
    .attr('fill-opacity', wetOpacity * 0.9);

  const stepW = x.step();
  groups
    .append('rect')
    .attr('x', -(stepW - x.bandwidth()) / 2)
    .attr('y', 0)
    .attr('width', stepW)
    .attr('height', innerH)
    .attr('fill', 'transparent')
    .style('cursor', 'crosshair')
    .on('mouseenter', (_, item) => {
      const bandX = x(item.label);
      hoverBand.attr('x', bandX - 2).attr('width', x.bandwidth() + 4).style('display', null);
      setHover({
        title: item.label,
        item,
        x: margin.left + bandX + x.bandwidth() / 2,
        containerW: width,
      });
    })
    .on('mouseleave', () => {
      hoverBand.style('display', 'none');
      setHover(null);
    });
}

export default function HourlyWeatherChart({
  hourlySeries,
  weekdaySeries,
  monthSeries,
  startHour,
  endHour,
  selectedStation,
  selectedRoute,
  precipMode,
  precipThreshold,
  onBrushHours,
}) {
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const suppressBrushRef = useRef(false);
  const size = useContainerSize(containerRef, INITIAL_SIZE);
  const [period, setPeriod] = useState('hour');
  const [hover, setHover] = useState(null);

  const isHourBrushed = startHour > 0 || endHour < 23;

  const series =
    period === 'hour' ? hourlySeries : period === 'weekday' ? weekdaySeries : monthSeries;

  const hasAnyData = series.some(
    (d) => (d.dryAvg !== null && d.dryAvg > 0) || (d.wetAvg !== null && d.wetAvg > 0)
  );
  const hasAnyWetHours = series.some((d) => d.wetHours > 0);
  const heading = PERIOD_MODES.find(([id]) => id === period)[2];

  useEffect(() => {
    setHover(null);
  }, [period]);

  useEffect(() => {
    if (!svgRef.current || !hasAnyData) return;
    const svg = select(svgRef.current);
    svg.selectAll('*').remove();

    const { width, height } = size;
    const margin = { top: 14, right: 16, bottom: 28, left: 42 };
    const innerW = Math.max(10, width - margin.left - margin.right);
    const innerH = Math.max(10, height - margin.top - margin.bottom);

    const g = svg
      .attr('width', width)
      .attr('height', height)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const maxY =
      max(series, (d) => Math.max(d.dryAvg || 0, d.wetAvg || 0)) || 1;
    const y = scaleLinear().domain([0, maxY * 1.14]).nice().range([innerH, 0]);

    const grid = g.append('g').call(axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(''));
    grid.select('.domain').remove();
    grid.selectAll('line').attr('stroke', '#e2e8f0');

    const yAxis = g.append('g').call(axisLeft(y).ticks(4));
    yAxis.selectAll('.domain, line').remove();
    yAxis.selectAll('text').attr('fill', '#475569').attr('font-size', 10);

    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -innerH / 2)
      .attr('y', -32)
      .attr('text-anchor', 'middle')
      .attr('fill', '#475569')
      .attr('font-size', 9.5)
      .attr('font-weight', 600)
      .text('Avg. trips / hr');

    const dryOpacity = precipMode === 'wet' ? 0.3 : 1;
    const wetOpacity = precipMode === 'dry' ? 0.3 : 1;
    const allOpacity = precipMode === 'all' ? 0.72 : 0.25;

    if (period !== 'hour') {
      drawGroupedBars({
        g,
        series,
        y,
        innerW,
        innerH,
        margin,
        width,
        dryOpacity,
        wetOpacity,
        allOpacity,
        setHover,
      });
      return;
    }

    const x = scaleLinear().domain([0, 24]).range([0, innerW]);

    if (isHourBrushed) {
      if (startHour > 0) {
        g.append('rect')
          .attr('x', 0)
          .attr('y', 0)
          .attr('width', x(startHour))
          .attr('height', innerH)
          .attr('fill', '#f1f5f9')
          .attr('fill-opacity', 0.72);
      }
      if (endHour < 23) {
        g.append('rect')
          .attr('x', x(endHour + 1))
          .attr('y', 0)
          .attr('width', Math.max(0, innerW - x(endHour + 1)))
          .attr('height', innerH)
          .attr('fill', '#f1f5f9')
          .attr('fill-opacity', 0.72);
      }
    }

    const xAxis = g
      .append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(
        axisBottom(x)
          .tickValues([0.5, 3.5, 6.5, 9.5, 12.5, 15.5, 18.5, 21.5, 23.5])
          .tickFormat((v) => `${String(Math.floor(v)).padStart(2, '0')}h`)
      );
    xAxis.selectAll('.domain, line').attr('stroke', '#94a3b8');
    xAxis.selectAll('text').attr('fill', '#475569').attr('font-size', 10);

    const allLine = line()
      .defined((d) => d.allAvg !== null)
      .x((d) => x(d.hour + 0.5))
      .y((d) => y(d.allAvg));

    const dryLine = line()
      .defined((d) => d.dryAvg !== null)
      .x((d) => x(d.hour + 0.5))
      .y((d) => y(d.dryAvg));

    const wetLine = line()
      .defined((d) => d.wetAvg !== null)
      .x((d) => x(d.hour + 0.5))
      .y((d) => y(d.wetAvg));

    g.append('path')
      .datum(hourlySeries)
      .attr('fill', 'none')
      .attr('stroke', '#475569')
      .attr('stroke-width', 1.4)
      .attr('stroke-dasharray', '4,3')
      .attr('stroke-opacity', allOpacity)
      .attr('d', allLine);

    g.append('path')
      .datum(hourlySeries)
      .attr('fill', 'none')
      .attr('stroke', '#d97706')
      .attr('stroke-width', 2.2)
      .attr('stroke-opacity', dryOpacity)
      .attr('d', dryLine);

    g.append('path')
      .datum(hourlySeries)
      .attr('fill', 'none')
      .attr('stroke', '#2563eb')
      .attr('stroke-width', 2.2)
      .attr('stroke-opacity', wetOpacity)
      .attr('d', wetLine);

    g.selectAll('.dot-dry')
      .data(hourlySeries.filter((d) => d.dryAvg !== null))
      .join('circle')
      .attr('cx', (d) => x(d.hour + 0.5))
      .attr('cy', (d) => y(d.dryAvg))
      .attr('r', (d) => (isHourBrushed && d.inRange ? 2.9 : 2.4))
      .attr('fill', '#d97706')
      .attr('fill-opacity', (d) =>
        isHourBrushed && !d.inRange ? dryOpacity * 0.35 : dryOpacity
      );

    g.selectAll('.dot-wet')
      .data(hourlySeries.filter((d) => d.wetAvg !== null))
      .join('circle')
      .attr('cx', (d) => x(d.hour + 0.5))
      .attr('cy', (d) => y(d.wetAvg))
      .attr('r', (d) => (isHourBrushed && d.inRange ? 2.9 : 2.4))
      .attr('fill', '#2563eb')
      .attr('fill-opacity', (d) =>
        isHourBrushed && !d.inRange ? wetOpacity * 0.35 : wetOpacity
      );

    const hoverLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', '#64748b')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .style('pointer-events', 'none')
      .style('display', 'none');

    const hoverAllDot = g
      .append('circle')
      .attr('r', 3.2)
      .attr('fill', '#475569')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.4)
      .style('pointer-events', 'none')
      .style('display', 'none');

    const hoverDryDot = g
      .append('circle')
      .attr('r', 4.2)
      .attr('fill', '#d97706')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.6)
      .style('pointer-events', 'none')
      .style('display', 'none');

    const hoverWetDot = g
      .append('circle')
      .attr('r', 4.2)
      .attr('fill', '#2563eb')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 1.6)
      .style('pointer-events', 'none')
      .style('display', 'none');

    const brush = brushX()
      .extent([
        [0, 0],
        [innerW, innerH],
      ])
      .on('end', (event) => {
        if (suppressBrushRef.current) return;
        if (!event.selection) {
          if (startHour !== 0 || endHour !== 23) {
            onBrushHours(0, 23);
          }
          return;
        }
        const [x0, x1] = event.selection;
        const sHr = Math.max(0, Math.min(23, Math.floor(x.invert(x0))));
        const eHr = Math.max(sHr, Math.min(23, Math.ceil(x.invert(x1)) - 1));
        if (sHr !== startHour || eHr !== endHour) {
          onBrushHours(sHr, eHr);
        }
      });

    const brushG = g.append('g').attr('class', 'd3-brush').call(brush);

    if (isHourBrushed) {
      suppressBrushRef.current = true;
      brushG.call(brush.move, [x(startHour), x(endHour + 1)]);
      suppressBrushRef.current = false;
    }

    brushG
      .on('mousemove', (event) => {
        const [mx] = pointer(event);
        const hr = Math.max(0, Math.min(23, Math.floor(x.invert(mx))));
        const item = hourlySeries[hr];
        const px = x(hr + 0.5);

        hoverLine.attr('x1', px).attr('x2', px).style('display', null);

        if (item.allAvg !== null) {
          hoverAllDot
            .attr('cx', px)
            .attr('cy', y(item.allAvg))
            .style('display', null);
        } else {
          hoverAllDot.style('display', 'none');
        }

        if (item.dryAvg !== null) {
          hoverDryDot
            .attr('cx', px)
            .attr('cy', y(item.dryAvg))
            .style('display', null);
        } else {
          hoverDryDot.style('display', 'none');
        }

        if (item.wetAvg !== null) {
          hoverWetDot
            .attr('cx', px)
            .attr('cy', y(item.wetAvg))
            .style('display', null);
        } else {
          hoverWetDot.style('display', 'none');
        }

        setHover({
          title: `${String(item.hour).padStart(2, '0')}:00–${String((item.hour + 1) % 24).padStart(2, '0')}:00`,
          item,
          x: margin.left + px,
          containerW: width,
        });
      })
      .on('mouseleave', () => {
        hoverLine.style('display', 'none');
        hoverAllDot.style('display', 'none');
        hoverDryDot.style('display', 'none');
        hoverWetDot.style('display', 'none');
        setHover(null);
      });
  }, [
    series,
    hourlySeries,
    period,
    startHour,
    endHour,
    isHourBrushed,
    size,
    precipMode,
    hasAnyData,
    onBrushHours,
  ]);

  return (
    <section
      className="flex min-h-[185px] flex-[1.05] flex-col overflow-hidden bg-white"
      aria-label="Hourly dry vs wet chart"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[12.5px] font-semibold text-slate-900">{heading}</h2>
            <div
              className="inline-flex divide-x divide-slate-300 overflow-hidden rounded-[3px] border border-slate-300"
              role="group"
              aria-label="Time grouping"
            >
              {PERIOD_MODES.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`cursor-pointer px-1.5 py-0.5 text-[10.5px] font-medium transition-colors ${
                    period === id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                  onClick={() => setPeriod(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <p className="truncate text-[11px] text-slate-500">
            {selectedRoute
              ? `${selectedRoute.origin.name} → ${selectedRoute.dest.name}`
              : selectedStation
                ? `Departures from ${selectedStation.name}`
                : 'Average departures per hour (all stations)'}
            {period === 'hour'
              ? isHourBrushed
                ? ` · Hours ${formatHourRange(startHour, endHour)}`
                : ' · Drag to filter hours'
              : isHourBrushed
                ? ` · Hours ${formatHourRange(startHour, endHour)}`
                : ''}
            {!hasAnyWetHours ? ` · No hours ≥ ${precipThreshold} mm/h in filter` : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 text-[11px] text-slate-700">
          <span
            className="inline-flex items-center gap-1.5 font-medium text-slate-600"
            style={{ opacity: precipMode === 'all' ? 0.85 : 0.35 }}
          >
            {period === 'hour' ? (
              <span className="w-3 border-t-[1.5px] border-dashed border-slate-600" />
            ) : (
              <span className="h-2.5 w-2.5 bg-slate-400" />
            )}
            All
          </span>
          <span
            className="inline-flex items-center gap-1.5 font-medium"
            style={{ opacity: precipMode === 'wet' ? 0.4 : 1 }}
          >
            <span className={period === 'hour' ? 'h-[2.5px] w-3 bg-amber-600' : 'h-2.5 w-2.5 bg-amber-600'} />
            Dry
          </span>
          <span
            className="inline-flex items-center gap-1.5 font-medium"
            style={{ opacity: precipMode === 'dry' ? 0.4 : 1 }}
          >
            <span className={period === 'hour' ? 'h-[2.5px] w-3 bg-blue-600' : 'h-2.5 w-2.5 bg-blue-600'} />
            Wet (&ge; {precipThreshold} mm/h)
          </span>
          {isHourBrushed && (
            <button
              type="button"
              className="cursor-pointer rounded-[3px] border border-slate-300 bg-white px-2 py-0.5 text-[10.5px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
              onClick={() => onBrushHours(0, 23)}
            >
              Clear hours
            </button>
          )}
        </div>
      </div>

      <div className="relative min-h-[140px] w-full flex-1 px-2 py-1" ref={containerRef}>
        {!hasAnyData ? (
          <div className="grid h-full min-h-[120px] place-items-center p-4 text-center text-xs text-slate-500">
            No departures match the selected filters.
          </div>
        ) : (
          <svg ref={svgRef} className="block h-full w-full" />
        )}

        {hover && (
          <div
            className="pointer-events-none absolute top-2.5 z-30 whitespace-nowrap rounded-[3px] border border-slate-400 bg-white px-2.5 py-1.5 text-[11px] leading-snug text-slate-900 shadow-sm"
            style={{
              left:
                hover.x > hover.containerW * 0.56
                  ? Math.max(8, hover.x - 195)
                  : hover.x + 12,
            }}
          >
            <div className="mb-1 border-b border-slate-200 pb-0.5 font-semibold tabular-nums text-slate-900">
              {hover.title}
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-slate-600">All:</span>
              <span className="tabular-nums">
                <strong>{formatRate(hover.item.allAvg)}</strong>/hr{' '}
                <span className="text-slate-500">
                  ({hover.item.dryHours + hover.item.wetHours}h)
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-amber-700">Dry:</span>
              <span className="tabular-nums">
                <strong>{formatRate(hover.item.dryAvg)}</strong>/hr{' '}
                <span className="text-slate-500">({hover.item.dryHours}h)</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-blue-700">Wet:</span>
              <span className="tabular-nums">
                <strong>{formatRate(hover.item.wetAvg)}</strong>/hr{' '}
                <span className="text-slate-500">({hover.item.wetHours}h)</span>
              </span>
            </div>
            {hover.item.changePct !== null && (
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-slate-200 pt-1">
                <span className="text-slate-600">Change:</span>
                <strong
                  className={`tabular-nums ${
                    hover.item.changePct <= 0 ? 'text-red-600' : 'text-emerald-600'
                  }`}
                >
                  {formatSignedPct(hover.item.changePct)}
                </strong>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
