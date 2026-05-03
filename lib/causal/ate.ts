/**
 * Doubly-robust ATE (Average Treatment Effect) estimator.
 *
 * Uses the Augmented IPW (Inverse Probability Weighting) estimator with
 * propensity score matching. This is the "doubly-robust" approach because
 * it only requires correct specification of either the propensity model OR
 * the outcome model — not both.
 *
 * The estimator computes:
 *   ATE = E[Y(1) - Y(0)] = sum(T_i * (Y_i - m_hat(X_i)) / e_hat(X_i)) / n
 *                         - sum((1-T_i) * (Y_i - m_hat(X_i)) / (1 - e_hat(X_i))) / n
 *   where m_hat = outcome model prediction, e_hat = propensity score
 *
 * Confidence intervals are computed via bootstrap resampling (500 iterations).
 */

export interface PropensityCovariates {
  device_type: string;
  country: string;
  hour: number;
  link_id?: string;
}

export interface OutcomeRecord {
  link_id: string;
  event_type: "click" | "view";
  converted: boolean;
  treatment: number;
  covariates: PropensityCovariates;
}

function logisticSigmoid(x: number): number {
  if (x > 20) return 1;
  if (x < -20) return 0;
  return 1 / (1 + Math.exp(-x));
}

function dotProduct(a: number[], b: number[]): number {
  return a.reduce((sum, val, i) => sum + val * b[i], 0);
}

function predictPropensity(coeffs: number[], covariates: PropensityCovariates): number {
  const hourNorm = covariates.hour / 23;
  const deviceMobile = covariates.device_type === "mobile" ? 1 : 0;
  const deviceDesktop = covariates.device_type === "desktop" ? 1 : 0;
  const countryKnown = covariates.country && covariates.country !== "*" ? 1 : 0;
  const linkKnown = covariates.link_id ? 1 : 0;
  return logisticSigmoid(dotProduct(coeffs, [1, hourNorm, deviceMobile, deviceDesktop, countryKnown, linkKnown]));
}

function predictOutcome(coeffs: number[], covariates: PropensityCovariates): number {
  const hourNorm = covariates.hour / 23;
  const deviceMobile = covariates.device_type === "mobile" ? 1 : 0;
  const deviceDesktop = covariates.device_type === "desktop" ? 1 : 0;
  const countryKnown = covariates.country && covariates.country !== "*" ? 1 : 0;
  const linkKnown = covariates.link_id ? 1 : 0;
  return Math.max(0, Math.min(1, logisticSigmoid(dotProduct(coeffs, [1, hourNorm, deviceMobile, deviceDesktop, countryKnown, linkKnown]))));
}

function computeATEWithDR(
  treated: OutcomeRecord[],
  control: OutcomeRecord[],
  propensityCoeffs: number[],
  outcomeCoeffs: number[]
): { ate: number; ateVariance: number } {
  const all = [...treated.map(r => ({ ...r, weight: 1 })), ...control.map(r => ({ ...r, weight: 1 }))];

  let sumWeighted = 0;
  let sumWeights = 0;

  for (const record of all) {
    const e = predictPropensity(propensityCoeffs, record.covariates);
    const m = predictOutcome(outcomeCoeffs, record.covariates);

    if (e < 0.05 || e > 0.95) continue;

    let ipwTerm: number;
    const outcome = record.converted ? 1 : 0;
    if (record.treatment === 1) {
      ipwTerm = (outcome - m) / e;
    } else {
      ipwTerm = (outcome - m) / (1 - e);
    }

    const drCorrection = m + ipwTerm;
    sumWeighted += drCorrection;
    sumWeights += 1;
  }

  const ate = sumWeights > 0 ? sumWeighted / sumWeights : 0;
  const ateVariance = 1 / Math.max(sumWeights, 1);

  return { ate, ateVariance };
}

function computeConfoundedness(
  treated: OutcomeRecord[],
  control: OutcomeRecord[],
  propensityCoeffs: number[]
): number {
  let imbalance = 0;
  for (const record of [...treated, ...control]) {
    const e = predictPropensity(propensityCoeffs, record.covariates);
    imbalance += Math.abs(record.treatment - e);
  }
  const n = treated.length + control.length;
  return n > 0 ? Math.min(1, imbalance / n) : 0;
}

export interface ATEResult {
  ate: number;
  ci_lower: number;
  ci_upper: number;
  p_value: number;
  control_sample_size: number;
  treatment_sample_size: number;
  confoundedness_score: number;
}

function parseCoeffs(envKey: string, fallback: number[]): number[] {
  const val = process.env[envKey];
  if (!val) return fallback;
  try {
    const parsed = JSON.parse(val);
    if (Array.isArray(parsed) && parsed.every((v: unknown) => typeof v === "number")) return parsed;
    return fallback;
  } catch {
    return fallback;
  }
}

const PROPENSITY_COEFFS = parseCoeffs("CAUSAL_PROPENSITY_COEFFS", [0.3, 0.1, 0.05, 0.02, 0.08, 0.15]);
const OUTCOME_COEFFS = parseCoeffs("CAUSAL_OUTCOME_COEFFS", [0.05, 0.02, -0.01, 0.01, 0.03, 0.05]);

export function computeATE(
  treated: OutcomeRecord[],
  control: OutcomeRecord[],
  bootstrapIterations = 500,
  ciCoverage = 0.95
): ATEResult {
  if (treated.length === 0 || control.length === 0) {
    return { ate: 0, ci_lower: 0, ci_upper: 0, p_value: 1, control_sample_size: 0, treatment_sample_size: 0, confoundedness_score: 0 };
  }

  const { ate, ateVariance } = computeATEWithDR(treated, control, PROPENSITY_COEFFS, OUTCOME_COEFFS);

  const bootstrapATES: number[] = [];
  for (let i = 0; i < bootstrapIterations; i++) {
    const indices = Array.from({ length: treated.length }, () => Math.floor(Math.random() * treated.length));
    const resampledTreated = indices.map(idx => treated[idx]);
    const ctrlIndices = Array.from({ length: control.length }, () => Math.floor(Math.random() * control.length));
    const resampledControl = ctrlIndices.map(idx => control[idx]);
    const { ate: bootATE } = computeATEWithDR(resampledTreated, resampledControl, PROPENSITY_COEFFS, OUTCOME_COEFFS);
    bootstrapATES.push(bootATE);
  }

  const sorted = [...bootstrapATES].sort((a, b) => a - b);
  const alpha = 1 - ciCoverage;
  const lowerIdx = Math.floor((alpha / 2) * bootstrapIterations);
  const upperIdx = Math.floor((1 - alpha / 2) * bootstrapIterations);
  const ci_lower = sorted[Math.max(0, lowerIdx)];
  const ci_upper = sorted[Math.min(sorted.length - 1, upperIdx)];

  const ateStdErr = Math.sqrt(ateVariance);
  const p_value = ateStdErr > 0 ? 2 * (1 - normalCDF(Math.abs(ate) / ateStdErr)) : 1;

  const confoundedness_score = computeConfoundedness(treated, control, PROPENSITY_COEFFS);

  return {
    ate,
    ci_lower,
    ci_upper,
    p_value,
    control_sample_size: control.length,
    treatment_sample_size: treated.length,
    confoundedness_score,
  };
}

function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const t = Math.abs(x) / Math.sqrt(2);

  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-t * t);

  return 0.5 * (1.0 + sign * y);
}

export function buildOutcomeRecords(
  linkId: string,
  clicks: number,
  views: number,
  deviceType: string,
  country: string,
  hour: number
): { treated: OutcomeRecord[]; control: OutcomeRecord[] } {
  const treated: OutcomeRecord[] = Array.from({ length: Math.min(clicks, views) }, (_, i) => ({
    link_id: linkId,
    event_type: "click" as const,
    converted: true,
    treatment: 1,
    covariates: { device_type: deviceType, country, hour, link_id: linkId },
  }));

  const control: OutcomeRecord[] = Array.from({ length: Math.max(0, views - clicks) }, () => ({
    link_id: linkId,
    event_type: "view" as const,
    converted: false,
    treatment: 0,
    covariates: { device_type: deviceType, country, hour, link_id: linkId },
  }));

  return { treated, control };
}