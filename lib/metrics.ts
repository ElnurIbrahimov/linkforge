const counters = new Map<string, number>();
const histograms = new Map<string, number[]>();

export function incCounter(name: string, labels?: Record<string, string>): void {
  const key = `${name}:${JSON.stringify(labels ?? {})}`;
  counters.set(key, (counters.get(key) ?? 0) + 1);
}

export function observeHistogram(name: string, labels: Record<string, string>, value: number): void {
  const key = `${name}:${JSON.stringify(labels)}`;
  const values = histograms.get(key) ?? [];
  values.push(value);
  if (values.length > 1000) values.splice(0, values.length - 1000);
  histograms.set(key, values);
}

export function getCounter(name: string, labels?: Record<string, string>): number {
  return counters.get(`${name}:${JSON.stringify(labels ?? {})}`) ?? 0;
}

export function getHistogramPercentiles(name: string, labels: Record<string, string>, percentiles: number[]): Record<number, number> {
  const values = histograms.get(`${name}:${JSON.stringify(labels)}`) ?? [];
  if (values.length === 0) return Object.fromEntries(percentiles.map(p => [p, 0]));
  const sorted = [...values].sort((a, b) => a - b);
  return Object.fromEntries(percentiles.map(p => [p, sorted[Math.floor(sorted.length * p / 100)]]));
}

export function prometheusExport(): string {
  const lines: string[] = [];
  for (const [key, value] of counters) {
    const idx = key.indexOf(":");
    if (idx === -1) continue;
    const name = key.slice(0, idx);
    const labelsJson = key.slice(idx + 1);
    let labels: Record<string, string>;
    try {
      labels = JSON.parse(labelsJson);
    } catch {
      labels = {};
    }
    const labelStr = Object.entries(labels).map(([k, v]) => `${k}="${v}"`).join(",");
    lines.push(`# TYPE ${name} counter`);
    lines.push(`${name}{${labelStr}} ${value}`);
  }
  for (const [key, values] of histograms) {
    const idx = key.indexOf(":");
    if (idx === -1) continue;
    const name = key.slice(0, idx);
    const labelsJson = key.slice(idx + 1);
    let labels: Record<string, string>;
    try {
      labels = JSON.parse(labelsJson);
    } catch {
      labels = {};
    }
    const labelStr = Object.entries(labels).map(([k, v]) => `${k}="${v}"`).join(",");
    lines.push(`# TYPE ${name} histogram`);
    const sorted = [...values].sort((a, b) => a - b);
    lines.push(`${name}{${labelStr},quantile="0.5"} ${percentile(sorted, 50)}`);
    lines.push(`${name}{${labelStr},quantile="0.95"} ${percentile(sorted, 95)}`);
    lines.push(`${name}{${labelStr},quantile="0.99"} ${percentile(sorted, 99)}`);
  }
  return lines.join("\n");
}

function percentile(sortedArr: number[], p: number): number {
  if (sortedArr.length === 0) return 0;
  const idx = Math.min(Math.floor(sortedArr.length * p / 100), sortedArr.length - 1);
  return sortedArr[idx];
}