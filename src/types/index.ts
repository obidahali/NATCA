export interface EnergyCalibration {
  a: number; // offset
  b: number; // slope
  c: number; // quadratic
}

export interface FWHMCalibration {
  a: number; // offset
  b: number; // slope
}

export interface EfficiencyPoint {
  energy: number;
  efficiency: number;
}

export interface IsotopeLine {
  energy: number;
  intensity: number;
}

export interface Isotope {
  id?: string;
  name: string;
  halfLife: number; // in seconds
  lines: IsotopeLine[];
  referenceDate?: string; // ISO date string
  initialActivity?: number; // Initial activity at referenceDate
}

export interface Peak {
  channel: number;
  energy: number;
  area: number;
  fwhm: number;
  netArea: number;
  background: number;
  uncertainty: number;
  isotope?: string;
  isBackground?: boolean;
}

export interface SpectrumData {
  id?: string;
  name: string;
  date: string;
  detector: string;
  liveTime: number;
  realTime: number;
  channels: number[];
  backgroundChannels?: number[];
  energyCalibration?: EnergyCalibration;
  fwhmCalibration?: FWHMCalibration;
  efficiencyCalibration?: EfficiencyPoint[];
}

export interface IsotopeActivity {
  isotope: string;
  activity: number;
  uncertainty: number;
  peaks: Peak[];
}

export interface ROI {
  id: string;
  startChannel: number;
  endChannel: number;
  startEnergy: number;
  endEnergy: number;
  totalCounts: number;
  netCounts: number;
  avgEnergy: number;
  stdDev?: number;
  efficiency?: number;
  identifiedIsotopes?: string[];
  label?: string;
}

export interface ReportConfig {
  header?: string;
  footer?: string;
  template: 'standard' | 'academic' | 'compact';
  includeChart: boolean;
  chartImage?: string; // base64
}

export interface Report {
  id?: string;
  spectrumId: string;
  date: string;
  content: string;
  results: IsotopeActivity[];
  config?: ReportConfig;
}
