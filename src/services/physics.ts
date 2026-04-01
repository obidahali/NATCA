import * as math from 'mathjs';
import { Peak, SpectrumData, Isotope, IsotopeActivity, IsotopeLine } from '../types';

/**
 * Basic peak search using a simplified Mariscotti method (second derivative).
 */
export function findPeaks(
  channels: number[], 
  backgroundChannels?: number[], 
  threshold: number = 3,
  liveTime: number = 1,
  realTime: number = 1
): Peak[] {
  const peaks: Peak[] = [];
  const n = channels.length;
  const correctionFactor = liveTime > 0 ? realTime / liveTime : 1;
  
  for (let i = 2; i < n - 2; i++) {
    const d2 = channels[i-2] - 2 * channels[i] + channels[i+2];
    
    if (d2 < -threshold * Math.sqrt(channels[i] + 1)) {
      if (channels[i] > channels[i-1] && channels[i] > channels[i+1]) {
        let sum = 0;
        let weightedSum = 0;
        let bgSum = 0;
        
        for (let j = i - 2; j <= i + 2; j++) {
          sum += channels[j];
          weightedSum += channels[j] * j;
          if (backgroundChannels) {
            bgSum += backgroundChannels[j];
          }
        }
        
        let b1 = 0, b2 = 0;
        // If no background spectrum is provided, estimate background from sidebands
        if (!backgroundChannels) {
          b1 = channels[i - 3] || channels[i - 2];
          b2 = channels[i + 3] || channels[i + 2];
          bgSum = ((b1 + b2) / 2) * 5; // Average of sidebands * window width
        }
        
        const centroid = sum > 0 ? weightedSum / sum : i;
        const netArea = (sum - bgSum) * correctionFactor;
        
        // Uncertainty calculation: sigma = sqrt(Sum + sigma_bg^2)
        // If backgroundChannels is provided, sigma_bg^2 = bgSum (Poisson).
        // If estimated from sidebands, sigma_bg^2 = (W/2)^2 * (b1 + b2) = 6.25 * (b1 + b2)
        // This accounts for the statistical variance of the background estimation.
        const uncertainty = (backgroundChannels 
          ? Math.sqrt(sum + bgSum) 
          : Math.sqrt(sum + 6.25 * (b1 + b2))) * correctionFactor;
        
        // Estimate FWHM
        let left = i, right = i;
        const halfMax = channels[i] / 2;
        while (left > 0 && channels[left] > halfMax) left--;
        while (right < n - 1 && channels[right] > halfMax) right++;
        const fwhm = (right - left);

        peaks.push({
          channel: centroid,
          energy: 0,
          area: sum * correctionFactor,
          fwhm: fwhm,
          netArea: netArea > 0 ? netArea : 0,
          background: bgSum * correctionFactor,
          uncertainty: uncertainty,
          isBackground: bgSum > 0.5 * sum // Heuristic for background peak
        });
      }
    }
  }
  return peaks;
}

/**
 * Energy calibration: E = a + b*ch + c*ch^2
 */
export function channelToEnergy(channel: number, a: number, b: number, c: number = 0): number {
  return a + b * channel + c * Math.pow(channel, 2);
}

/**
 * Identify isotopes based on energy lines
 */
export function identifyIsotopes(peaks: Peak[], library: Isotope[], tolerance: number = 2): Peak[] {
  return peaks.map(peak => {
    const match = library.find(iso => 
      iso.lines.some(line => Math.abs(line.energy - peak.energy) < tolerance)
    );
    return { ...peak, isotope: match?.name };
  });
}

/**
 * Interpolate efficiency for a given energy using log-log linear interpolation.
 * Standard for gamma spectroscopy efficiency curves.
 */
export function interpolateEfficiency(energy: number, calibration: { energy: number; efficiency: number }[]): number {
  if (!calibration || calibration.length === 0) return 1;
  const sorted = [...calibration].sort((a, b) => a.energy - b.energy);
  
  // Handle edge cases
  if (energy <= sorted[0].energy) return sorted[0].efficiency;
  if (energy >= sorted[sorted.length - 1].energy) return sorted[sorted.length - 1].efficiency;
  
  for (let i = 0; i < sorted.length - 1; i++) {
    const p1 = sorted[i];
    const p2 = sorted[i+1];
    
    if (energy >= p1.energy && energy <= p2.energy) {
      // Log-log interpolation: ln(eff) = ln(eff1) + [ln(E) - ln(E1)] / [ln(E2) - ln(E1)] * [ln(eff2) - ln(eff1)]
      // This is equivalent to: eff = eff1 * (E / E1) ^ [ln(eff2 / eff1) / ln(E2 / E1)]
      
      // Fallback to linear if any values are zero or negative (though they shouldn't be for efficiency)
      if (p1.energy <= 0 || p2.energy <= 0 || p1.efficiency <= 0 || p2.efficiency <= 0) {
        const t = (energy - p1.energy) / (p2.energy - p1.energy);
        return p1.efficiency + t * (p2.efficiency - p1.efficiency);
      }
      
      const logE = Math.log(energy);
      const logE1 = Math.log(p1.energy);
      const logE2 = Math.log(p2.energy);
      const logEff1 = Math.log(p1.efficiency);
      const logEff2 = Math.log(p2.efficiency);
      
      const logEff = logEff1 + ((logE - logE1) / (logE2 - logE1)) * (logEff2 - logEff1);
      return Math.exp(logEff);
    }
  }
  return 1;
}

/**
 * Calculate activity for an isotope based on multiple peaks.
 * Weighted average of activities from individual peaks.
 */
export function calculateIsotopeActivity(
  isotope: Isotope,
  peaks: Peak[],
  realTime: number,
  efficiencyCalibration: { energy: number; efficiency: number }[]
): IsotopeActivity {
  const results: { activity: number; weight: number }[] = [];
  const matchedPeaks: Peak[] = [];

  isotope.lines.forEach(line => {
    // Find the closest peak within 2 keV tolerance
    const matches = peaks
      .filter(p => Math.abs(p.energy - line.energy) < 2)
      .sort((a, b) => Math.abs(a.energy - line.energy) - Math.abs(b.energy - line.energy));
    
    const peak = matches[0];
    
    if (peak && peak.netArea > 0) {
      const eff = interpolateEfficiency(line.energy, efficiencyCalibration);
      
      // Activity (Bq) = NetArea / (Efficiency * Intensity * RealTime)
      // Note: NetArea is already live-time corrected to real-time equivalent counts.
      const activity = peak.netArea / (eff * line.intensity * realTime);
      
      // Uncertainty propagation (Poisson statistics from peak area)
      const uncertainty = peak.uncertainty / (eff * line.intensity * realTime);
      
      if (uncertainty > 0) {
        // Statistical weight for weighted average
        const weight = 1 / Math.pow(uncertainty, 2);
        results.push({ activity, weight });
        
        // Track which peaks were used for this isotope
        if (!matchedPeaks.some(p => p.channel === peak.channel)) {
          matchedPeaks.push({ ...peak, isotope: isotope.name });
        }
      }
    }
  });

  if (results.length === 0) {
    return { isotope: isotope.name, activity: 0, uncertainty: 0, peaks: [] };
  }

  // Calculate weighted average of activities from different gamma lines
  const totalWeight = results.reduce((acc, r) => acc + r.weight, 0);
  const weightedActivity = results.reduce((acc, r) => acc + r.activity * r.weight, 0) / totalWeight;
  
  // Combined uncertainty for the weighted average
  const weightedUncertainty = Math.sqrt(1 / totalWeight);

  return {
    isotope: isotope.name,
    activity: weightedActivity,
    uncertainty: weightedUncertainty,
    peaks: matchedPeaks
  };
}
