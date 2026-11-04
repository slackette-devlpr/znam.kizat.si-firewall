import { useId } from 'react';

const WIDTH = 640;
const HEIGHT = 360;
const MARGIN = { top: 24, right: 20, bottom: 72, left: 64 };
const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'];
const MAX_SERIES = 6;
const MAX_POINTS = 500;
const MAX_ABS_VALUE = 1e12;
const MAX_BAR_CATEGORIES = 12;

function niceStep(range) {
  const roughStep = range / 5;
  if (!Number.isFinite(roughStep) || roughStep <= 0) return range;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  if (!Number.isFinite(magnitude) || magnitude === 0) return roughStep;
  const fraction = roughStep / magnitude;
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return niceFraction * magnitude;
}

function ticksFor(min, max) {
  const step = niceStep(max - min);
  const first = Math.ceil(min / step) * step;
  const ticks = [];
  for (let value = first; value <= max + step * 1e-8 && ticks.length < 8; value += step) {
    ticks.push(Number(value.toPrecision(12)));
  }
  return ticks;
}

function formatTick(value) {
  return Number(value.toPrecision(4)).toString();
}

function cleanLabel(value, fallback, limit = 80) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : fallback;
}

function shortLabel(value, limit) {
  const text = typeof value === 'string' ? value : String(value);
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
}

function validRange(range) {
  return (
    Array.isArray(range) &&
    range.length === 2 &&
    range.every((value) => Number.isFinite(value) && Math.abs(value) <= MAX_ABS_VALUE) &&
    range[0] < range[1]
  );
}

function normalizeGraph(graph) {
  if (!graph || typeof graph !== 'object' || !Array.isArray(graph.series)) return null;
  if (graph.series.length === 0 || graph.series.length > MAX_SERIES) return null;
  if (graph.xRange != null && !validRange(graph.xRange)) return null;
  if (graph.yRange != null && !validRange(graph.yRange)) return null;

  const series = graph.series.map((item, index) => {
    if (!item || !Array.isArray(item.points) || item.points.length === 0 || item.points.length > MAX_POINTS) {
      return null;
    }

    if (item.type != null && !['line', 'scatter', 'bar'].includes(item.type)) return null;
    const type = ['scatter', 'bar'].includes(item.type) ? item.type : 'line';
    const points = item.points.map((point) => {
      if (type === 'bar') {
        if (
          !Array.isArray(point) ||
          point.length !== 2 ||
          typeof point[0] !== 'string' ||
          !point[0].trim() ||
          !Number.isFinite(point[1]) ||
          Math.abs(point[1]) > MAX_ABS_VALUE
        ) {
          return undefined;
        }
        return { x: point[0].trim().slice(0, 40), y: point[1] };
      }

      if (Array.isArray(point) && point.length === 2 && point[0] === null && point[1] === null) {
        return type === 'line' ? null : undefined;
      }
      if (!Array.isArray(point) || point.length !== 2) return undefined;
      const [x, y] = point;
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        Math.abs(x) > MAX_ABS_VALUE ||
        Math.abs(y) > MAX_ABS_VALUE
      ) {
        return undefined;
      }
      return { x, y };
    });

    if (points.some((point) => point === undefined)) return null;
    if (type === 'line' && points.filter(Boolean).length < 2) return null;
    if (type === 'scatter' && points.length === 0) return null;
    return {
      name: cleanLabel(item.name, `Niz ${index + 1}`, 40) || `Niz ${index + 1}`,
      type,
      points,
    };
  });
  if (series.some((item) => !item)) return null;

  const hasBars = series.some((item) => item.type === 'bar');
  if (hasBars && series.some((item) => item.type !== 'bar')) return null;
  if (hasBars && graph.xRange != null) return null;
  if (hasBars && graph.yRange && (graph.yRange[0] > 0 || graph.yRange[1] < 0)) return null;
  if (
    hasBars &&
    series.some((item) => new Set(item.points.map((point) => point.x)).size !== item.points.length)
  ) {
    return null;
  }

  let minX;
  let maxX;
  let minY;
  let maxY;
  let categories = [];
  if (hasBars) {
    categories = [...new Set(series.flatMap((item) => item.points.map((point) => point.x)))];
    if (categories.length > MAX_BAR_CATEGORIES) return null;
    const values = series.flatMap((item) => item.points.map((point) => point.y));
    minX = 0;
    maxX = categories.length;
    minY = Math.min(0, ...values);
    maxY = Math.max(0, ...values);
    if (minY === maxY) {
      minY = -1;
      maxY = 1;
    }
  } else {
    const points = series.flatMap((item) => item.points.filter(Boolean));
    minX = Math.min(...points.map((point) => point.x));
    maxX = Math.max(...points.map((point) => point.x));
    minY = Math.min(...points.map((point) => point.y));
    maxY = Math.max(...points.map((point) => point.y));

    if (minX === maxX) {
      const padding = Math.abs(minX) * 0.1 || 1;
      minX -= padding;
      maxX += padding;
    }
    if (minY === maxY) {
      const padding = Math.abs(minY) * 0.1 || 1;
      minY -= padding;
      maxY += padding;
    } else {
      const padding = (maxY - minY) * 0.08;
      minY -= padding;
      maxY += padding;
    }
  }

  if (graph.xRange) [minX, maxX] = graph.xRange;
  if (graph.yRange) [minY, maxY] = graph.yRange;

  return {
    title: cleanLabel(graph.title, 'Graf'),
    xLabel: cleanLabel(graph.xLabel, hasBars ? 'Kategorija' : 'x', 40),
    yLabel: cleanLabel(graph.yLabel, 'y', 40),
    series,
    categories,
    hasBars,
    minX,
    maxX,
    minY,
    maxY,
  };
}

function splitLineSegments(points) {
  return points.reduce((segments, point) => {
    if (!point) {
      if (segments[segments.length - 1].length > 0) segments.push([]);
    } else {
      segments[segments.length - 1].push(point);
    }
    return segments;
  }, [[]]).filter((segment) => segment.length > 1);
}

function GraphSvg({ graph }) {
  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (value) => MARGIN.left + ((value - graph.minX) / (graph.maxX - graph.minX)) * plotWidth;
  const y = (value) => MARGIN.top + ((graph.maxY - value) / (graph.maxY - graph.minY)) * plotHeight;
  const xTicks = graph.hasBars ? [] : ticksFor(graph.minX, graph.maxX);
  const yTicks = ticksFor(graph.minY, graph.maxY);
  const baseline = y(Math.max(graph.minY, Math.min(0, graph.maxY)));
  const clipId = `graph-plot-${useId().replace(/:/g, '')}`;
  const barWidth = graph.hasBars
    ? (plotWidth / graph.categories.length) * 0.8 / graph.series.length
    : 0;
  const categoryLabelStep = graph.categories.length > 6 ? 2 : 1;
  const categoryLabelMax = graph.categories.length <= 4 ? 16 : graph.categories.length <= 6 ? 12 : 10;

  return (
    <svg
      className="tutor-graph__svg"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={graph.title}
    >
      <title>{graph.title}</title>
      <defs>
        <clipPath id={clipId}>
          <rect x={MARGIN.left} y={MARGIN.top} width={plotWidth} height={plotHeight} />
        </clipPath>
      </defs>
      {xTicks.map((tick) => (
        <g key={`x-${tick}`}>
          <line className="tutor-graph__grid" x1={x(tick)} y1={MARGIN.top} x2={x(tick)} y2={HEIGHT - MARGIN.bottom} />
          <text className="tutor-graph__tick" x={x(tick)} y={HEIGHT - MARGIN.bottom + 20} textAnchor="middle">
            {formatTick(tick)}
          </text>
        </g>
      ))}
      {graph.hasBars && graph.categories.map((category, index) => {
        if (index % categoryLabelStep !== 0) return null;
        const tickX = MARGIN.left + ((index + 0.5) / graph.categories.length) * plotWidth;
        const tickY = HEIGHT - MARGIN.bottom + 20;
        return (
          <g key={category}>
            <text
              className="tutor-graph__tick"
              x={tickX}
              y={tickY}
              textAnchor="middle"
            >
              {shortLabel(category, categoryLabelMax)}
              <title>{category}</title>
            </text>
          </g>
        );
      })}
      {yTicks.map((tick) => (
        <g key={`y-${tick}`}>
          <line className="tutor-graph__grid" x1={MARGIN.left} y1={y(tick)} x2={WIDTH - MARGIN.right} y2={y(tick)} />
          <text className="tutor-graph__tick" x={MARGIN.left - 10} y={y(tick) + 4} textAnchor="end">
            {formatTick(tick)}
          </text>
        </g>
      ))}
      <line className="tutor-graph__axis" x1={MARGIN.left} y1={baseline} x2={WIDTH - MARGIN.right} y2={baseline} />
      {!graph.hasBars && (
        <line
          className="tutor-graph__axis"
          x1={x(Math.max(graph.minX, Math.min(0, graph.maxX)))}
          y1={MARGIN.top}
          x2={x(Math.max(graph.minX, Math.min(0, graph.maxX)))}
          y2={HEIGHT - MARGIN.bottom}
        />
      )}
      <g clipPath={`url(#${clipId})`}>
        {graph.series.map((item, seriesIndex) => (
          <g key={`${item.name}-${seriesIndex}`} className="tutor-graph__series" style={{ '--series-color': COLORS[seriesIndex] }}>
            {item.type === 'line' && splitLineSegments(item.points).map((segment, segmentIndex) => (
              <polyline
                key={`segment-${segmentIndex}`}
                className="tutor-graph__line"
                points={segment.map((point) => `${x(point.x)},${y(point.y)}`).join(' ')}
              />
            ))}
            {item.type === 'bar' && item.points.map((point, pointIndex) => {
              const categoryIndex = graph.categories.indexOf(point.x);
              const groupWidth = barWidth * graph.series.length;
              const barX = MARGIN.left +
                ((categoryIndex + 0.5) / graph.categories.length) * plotWidth -
                groupWidth / 2 +
                seriesIndex * barWidth;
              const top = y(Math.max(0, point.y));
              const bottom = y(Math.min(0, point.y));
              return (
                <rect
                  key={`${point.x}-${pointIndex}`}
                  className="tutor-graph__bar"
                  x={barX}
                  y={top}
                  width={barWidth}
                  height={Math.max(1, bottom - top)}
                  rx="3"
                >
                  <title>{`${item.name}: ${point.x}, ${formatTick(point.y)}`}</title>
                </rect>
              );
            })}
            {item.type === 'scatter' && item.points.map((point, pointIndex) => point && (
              <circle
                key={`${point.x}-${point.y}-${pointIndex}`}
                className="tutor-graph__point"
                cx={x(point.x)}
                cy={y(point.y)}
                r="4"
              >
                <title>{`${item.name}: (${formatTick(point.x)}, ${formatTick(point.y)})`}</title>
              </circle>
            ))}
          </g>
        ))}
      </g>
      <text className="tutor-graph__label" x={MARGIN.left + plotWidth / 2} y={HEIGHT - 8} textAnchor="middle">
        {graph.xLabel}
      </text>
      <text
        className="tutor-graph__label"
        x="16"
        y={MARGIN.top + plotHeight / 2}
        textAnchor="middle"
        transform={`rotate(-90 16 ${MARGIN.top + plotHeight / 2})`}
      >
        {graph.yLabel}
      </text>
    </svg>
  );
}

export function Graph({ source }) {
  let parsed;
  try {
    parsed = JSON.parse(source);
  } catch {
    return <pre className="tutor-graph__invalid"><code>{source}</code></pre>;
  }

  const graph = normalizeGraph(parsed);
  if (!graph) return <pre className="tutor-graph__invalid"><code>{source}</code></pre>;

  return (
    <figure className="tutor-graph">
      <figcaption className="tutor-graph__title">{graph.title}</figcaption>
      <GraphSvg graph={graph} />
      {graph.series.length > 1 && (
        <ul className="tutor-graph__legend">
          {graph.series.map((item, index) => (
            <li key={`${item.name}-${index}`} style={{ '--series-color': COLORS[index] }}>
              <span
                className={`tutor-graph__legend-marker tutor-graph__legend-marker--${item.type}`}
                aria-hidden="true"
              />
              {item.name}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
