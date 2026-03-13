/**
 * MAX-OF-N NULL HYPOTHESIS TEST
 *
 * When N basins/towers score in a narrow band (approximately uniform),
 * the maximum score is statistically guaranteed to be high but meaningless.
 * The winner didn't win by merit — it won the noise lottery.
 *
 * CDF of max(N uniform [0,1]) = r^N
 * Expected max = N / (N + 1)
 * Std dev = 1 / ((N + 1) * sqrt(N + 2))
 *
 * This module tests whether a winner genuinely stands out from the field
 * or is indistinguishable from the maximum of N uniform random draws.
 * Same role as Brownian motion null for price movements: "did the organism
 * actually choose, or did the max function choose for it?"
 */

export interface NullTestResult {
  genuine: boolean;
  winnerScore: number;
  expectedMax: number;
  sigma: number;
  zScore: number;
  n: number;
  sigmaThreshold: number;
}

export function expectedMaxOfN(n: number): number {
  if (n <= 0) return 0;
  return n / (n + 1);
}

export function stdDevMaxOfN(n: number): number {
  if (n <= 0) return 1;
  return 1 / ((n + 1) * Math.sqrt(n + 2));
}

/**
 * Test whether a winner score is genuinely differentiated or just the
 * statistical maximum of N approximately-uniform draws.
 *
 * z < sigmaThreshold  ->  genuine (winner below noise ceiling)
 * z >= sigmaThreshold ->  noise   (winner at expected max-of-N)
 */
export function testWinnerAgainstNull(
  winnerScore: number,
  n: number,
  sigmaThreshold: number = 2.0,
): NullTestResult {
  if (n <= 1) {
    return {
      genuine: true,
      winnerScore,
      expectedMax: winnerScore,
      sigma: 0,
      zScore: 0,
      n,
      sigmaThreshold,
    };
  }

  const mu = expectedMaxOfN(n);
  const sigma = stdDevMaxOfN(n);
  const z = (winnerScore - mu) / sigma;

  return {
    genuine: z < sigmaThreshold,
    winnerScore,
    expectedMax: mu,
    sigma,
    zScore: z,
    n,
    sigmaThreshold,
  };
}

/**
 * Entropy-ratio test for probability field collapse.
 *
 * field.entropy / log(N) measures how close the distribution is to
 * uniform (maximum entropy). ratio > threshold means the softmax
 * distribution is effectively flat and the collapse picked from noise.
 */
export function testEntropyRatio(
  fieldEntropy: number,
  permittedCount: number,
  threshold: number = 0.95,
): { genuine: boolean; ratio: number; maxEntropy: number; threshold: number } {
  if (permittedCount <= 1) {
    return { genuine: true, ratio: 0, maxEntropy: 0, threshold };
  }

  const maxEntropy = Math.log(permittedCount);
  if (maxEntropy <= 0) {
    return { genuine: true, ratio: 0, maxEntropy: 0, threshold };
  }

  const ratio = fieldEntropy / maxEntropy;

  return {
    genuine: ratio < threshold,
    ratio,
    maxEntropy,
    threshold,
  };
}
