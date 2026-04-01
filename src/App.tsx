import React, { useState, useEffect, useMemo } from 'react';
import { 
  signInWithPopup, 
  signInWithRedirect,
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User,
  signOut 
} from 'firebase/auth';
import { auth } from './firebase';
import { dbService } from './services/db';
import { parseCNF } from './services/cnfParser';
import { findPeaks, channelToEnergy, identifyIsotopes, calculateIsotopeActivity, interpolateEfficiency } from './services/physics';
import { SpectrumData, Peak, Isotope, Report, IsotopeActivity, ROI, ReportConfig } from './types';
import { cn } from './lib/utils';
import { 
  Activity, 
  Upload, 
  Database, 
  FileText, 
  Settings, 
  LogOut, 
  User as UserIcon,
  ChevronRight,
  ChevronLeft,
  Plus,
  ShieldAlert,
  Filter
} from 'lucide-react';

// Components
import { SpectrumChart, SpectrumChartHandle } from './components/SpectrumChart';
import { PeakTable } from './components/PeakTable';
import { CalibrationEditor } from './components/CalibrationEditor';
import { IsotopeLibrary } from './components/IsotopeLibrary';
import { ReportViewer } from './components/ReportViewer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PeakDetail } from './components/PeakDetail';
import { ReportConfigModal } from './components/ReportConfigModal';

type Tab = 'spectrum' | 'calibration' | 'isotopes' | 'reports';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('spectrum');
  const [spectrum, setSpectrum] = useState<SpectrumData | null>(null);
  const [peaks, setPeaks] = useState<Peak[]>([]);
  const [activities, setActivities] = useState<IsotopeActivity[]>([]);
  const [isotopes, setIsotopes] = useState<Isotope[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [selectedPeakIndex, setSelectedPeakIndex] = useState<number | undefined>(undefined);
  const [rois, setRois] = useState<ROI[]>([]);
  const [showBackground, setShowBackground] = useState(true);
  const [peakFilter, setPeakFilter] = useState<'all' | 'identified' | 'unidentified' | 'no-background'>('all');
  const [showReportConfig, setShowReportConfig] = useState(false);
  const [reportConfig, setReportConfig] = useState<ReportConfig>({
    template: 'standard',
    includeChart: true,
    header: 'RADSPECTRA PRO ANALYSIS',
    footer: 'CONFIDENTIAL - FOR LABORATORY USE ONLY'
  });
  const [selectedReportIndex, setSelectedReportIndex] = useState(0);
  const chartRef = React.useRef<SpectrumChartHandle>(null);

  const filteredPeaks = useMemo(() => {
    return peaks.filter(peak => {
      if (peakFilter === 'identified') return !!peak.isotope;
      if (peakFilter === 'unidentified') return !peak.isotope;
      if (peakFilter === 'no-background') return !peak.isBackground;
      return true;
    });
  }, [peaks, peakFilter]);

  const selectedPeak = selectedPeakIndex !== undefined ? filteredPeaks[selectedPeakIndex] : null;
  const selectedIsotope = selectedPeak?.isotope ? isotopes.find(iso => iso.name === selectedPeak.isotope) : undefined;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      const unsubIsos = dbService.subscribe('isotopes', setIsotopes);
      const unsubReports = dbService.subscribe('reports', setReports);
      return () => {
        unsubIsos();
        unsubReports();
      };
    }
  }, [user]);

  const handleLogin = async () => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setLoginError(null);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (e: any) {
      if (e.code === 'auth/popup-closed-by-user') {
        console.log('Login popup closed by user');
      } else if (e.code === 'auth/popup-blocked') {
        setLoginError('The login popup was blocked by your browser. Please allow popups for this site or try the redirect method below.');
      } else {
        console.error('Login error:', e);
        setLoginError(e.message || 'An unexpected error occurred during login.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLoginRedirect = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithRedirect(auth, provider);
    } catch (e: any) {
      console.error('Redirect login error:', e);
      setLoginError(e.message || 'An unexpected error occurred during redirect login.');
    }
  };

  const handleNextPeak = () => {
    if (filteredPeaks.length === 0) return;
    setSelectedPeakIndex(prev => {
      if (prev === undefined || prev >= filteredPeaks.length - 1) return 0;
      return prev + 1;
    });
  };

  const handlePrevPeak = () => {
    if (filteredPeaks.length === 0) return;
    setSelectedPeakIndex(prev => {
      if (prev === undefined || prev <= 0) return filteredPeaks.length - 1;
      return prev - 1;
    });
  };

  const handleROIAdd = (start: number, end: number) => {
    if (!spectrum) return;
    
    const startCh = Math.min(start, end);
    const endCh = Math.max(start, end);
    
    let totalCounts = 0;
    let netCounts = 0;
    let weightedEnergy = 0;
    
    const startEnergy = channelToEnergy(startCh, spectrum.energyCalibration?.a || 0, spectrum.energyCalibration?.b || 1);
    const endEnergy = channelToEnergy(endCh, spectrum.energyCalibration?.a || 0, spectrum.energyCalibration?.b || 1);
    
    const countsInROI = [];
    for (let i = startCh; i <= endCh; i++) {
      const counts = spectrum.channels[i] || 0;
      const bg = spectrum.backgroundChannels ? (spectrum.backgroundChannels[i] || 0) : 0;
      const energy = channelToEnergy(
        i, 
        spectrum.energyCalibration?.a || 0, 
        spectrum.energyCalibration?.b || 1, 
        spectrum.energyCalibration?.c || 0
      );
      
      totalCounts += counts;
      netCounts += (counts - bg);
      weightedEnergy += counts * energy;
      countsInROI.push(counts);
    }
    
    const avgEnergy = totalCounts > 0 ? weightedEnergy / totalCounts : 0;
    const mean = totalCounts / (endCh - startCh + 1);
    const variance = countsInROI.reduce((acc, c) => acc + Math.pow(c - mean, 2), 0) / countsInROI.length;
    const stdDev = Math.sqrt(variance);
    
    const efficiency = interpolateEfficiency(avgEnergy, spectrum.efficiencyCalibration || []);
    const identifiedIsotopes = isotopes.filter(iso => 
      iso.lines.some(line => line.energy >= startEnergy && line.energy <= endEnergy)
    ).map(iso => iso.name);
    
    const newROI: ROI = {
      id: Math.random().toString(36).substr(2, 9),
      startChannel: startCh,
      endChannel: endCh,
      startEnergy,
      endEnergy,
      totalCounts,
      netCounts,
      avgEnergy,
      stdDev,
      efficiency,
      identifiedIsotopes,
      label: `ROI ${rois.length + 1}`
    };
    
    setRois([...rois, newROI]);
  };

  const handleROIDelete = (id: string) => {
    setRois(rois.filter(r => r.id !== id));
  };

  const formatReport = (spec: SpectrumData, peaks: Peak[], activities: IsotopeActivity[], currentRois: ROI[] = [], config?: ReportConfig) => {
    const date = new Date().toLocaleString();
    const deadTime = spec.realTime > 0 ? ((spec.realTime - spec.liveTime) / spec.realTime * 100).toFixed(2) : '0.00';
    const reportId = Math.random().toString(36).substr(2, 9).toUpperCase();
    const totalCounts = spec.channels.reduce((a, b) => a + b, 0);
    const countRate = spec.liveTime > 0 ? totalCounts / spec.liveTime : 0;
    
    const header = config?.header || 'SPECTROSCOPIC ANALYSIS REPORT';
    const footer = config?.footer || 'Generated by RadSpectra Pro';
    const template = config?.template || 'standard';
    
    if (template === 'compact') {
      return `
# ${header}
**ID:** ${reportId} | **Date:** ${date}
**Sample:** ${spec.name} | **Detector:** ${spec.detector}
**Live/Real:** ${spec.liveTime.toFixed(1)}/${spec.realTime.toFixed(1)}s (${deadTime}% DT)

---

### QUANTIFICATION
| Isotope | Activity (Bq) | ± (Bq) |
| :--- | :--- | :--- |
${activities.map(act => `| **${act.isotope}** | ${act.activity.toExponential(2)} | ${act.uncertainty.toExponential(2)} |`).join('\n')}

---

### PEAKS
| E (keV) | Area | FWHM |
| :--- | :--- | :--- |
${peaks.slice(0, 10).map(p => `| ${p.energy.toFixed(1)} | ${p.netArea.toFixed(0)} | ${p.fwhm.toFixed(2)} |`).join('\n')}

*${footer}*
      `;
    }

    if (template === 'academic') {
      return `
\\begin{center}
{\\huge \\textbf{${header}}} \\\\
\\vspace{0.5cm}
\\textbf{Report ID:} ${reportId} \\quad \\textbf{Date:} ${date}
\\end{center}

\\section{Experimental Setup}
The sample \\textbf{${spec.name}} was analyzed using detector \\textbf{${spec.detector}}. 
The acquisition parameters were set to a live time of ${spec.liveTime.toFixed(2)}~s and a real time of ${spec.realTime.toFixed(2)}~s, resulting in a dead time of ${deadTime}\\%.

${config?.includeChart && config?.chartImage ? `
\\section{Spectral Data}
![Spectrum Chart](${config.chartImage})
` : ''}

\\section{Analysis Results}
The following isotopes were identified and quantified:
| Isotope | Activity (Bq) | Uncertainty (Bq) |
| :--- | :--- | :--- |
${activities.map(act => `| ${act.isotope} | ${act.activity.toExponential(4)} | ${act.uncertainty.toExponential(4)} |`).join('\n')}

\\section{Conclusion}
Analysis performed using RadSpectra Pro v2.5. All results are reported at 1-sigma confidence level.

\\vfill
\\centering
\\textit{${footer}}
      `;
    }

    // Standard template
    return `
# ${header}
**Report ID:** ${reportId}
**Date:** ${date}

---

## 1. SAMPLE INFORMATION
| Parameter | Value |
| :--- | :--- |
| **Sample Name** | ${spec.name} |
| **Collection Date** | ${spec.date} |
| **Detector ID** | ${spec.detector} |
| **Live Time** | ${spec.liveTime.toFixed(2)} s |
| **Real Time** | ${spec.realTime.toFixed(2)} s |
| **Dead Time** | ${deadTime} % |
| **Total Counts** | ${totalCounts.toLocaleString()} |
| **Mean Count Rate** | ${countRate.toFixed(2)} cps |

---

${config?.includeChart && config?.chartImage ? `
## 2. SPECTRAL VISUALIZATION
![Spectrum Chart](${config.chartImage})

---
` : ''}

## ${config?.includeChart ? '3' : '2'}. CALIBRATION PARAMETERS
### ${config?.includeChart ? '3.1' : '2.1'} Energy Calibration
*E = a + b·ch + c·ch²*
| Coefficient | Value |
| :--- | :--- |
| **a (Offset)** | ${spec.energyCalibration?.a.toExponential(4) || '0.0000e+0'} |
| **b (Slope)** | ${spec.energyCalibration?.b.toExponential(4) || '1.0000e+0'} |
| **c (Quadratic)** | ${spec.energyCalibration?.c.toExponential(4) || '0.0000e+0'} |

### ${config?.includeChart ? '3.2' : '2.2'} FWHM Calibration
*FWHM = a + b·E*
| Coefficient | Value |
| :--- | :--- |
| **a (Offset)** | ${spec.fwhmCalibration?.a.toExponential(4) || '0.0000e+0'} |
| **b (Slope)** | ${spec.fwhmCalibration?.b.toExponential(4) || '0.0000e+0'} |

---

## ${config?.includeChart ? '4' : '3'}. QUANTIFICATION RESULTS
| Isotope | Activity (Bq) | Uncertainty (± Bq) | Rel. Error (%) |
| :--- | :--- | :--- | :--- |
${activities.length > 0 ? activities.map(act => `| **${act.isotope}** | ${act.activity.toExponential(3)} | ${act.uncertainty.toExponential(3)} | ${(act.uncertainty / act.activity * 100).toFixed(2)}% |`).join('\n') : '| --- | --- | --- | --- |'}

---

## ${config?.includeChart ? '5' : '4'}. PEAK IDENTIFICATION MATRIX
| Energy (keV) | Net Area | Uncertainty | FWHM (keV) | Isotope |
| :--- | :--- | :--- | :--- | :--- |
${peaks.length > 0 ? peaks.map(p => `| ${p.energy.toFixed(2)} | ${p.netArea.toFixed(0)} | ${p.uncertainty.toFixed(1)} | ${p.fwhm.toFixed(2)} | ${p.isotope || '---'} |`).join('\n') : '| --- | --- | --- | --- | --- |'}

---

## ${config?.includeChart ? '6' : '5'}. REGION OF INTEREST (ROI) ANALYSIS
| Label | Range (keV) | Net Counts | Centroid | Efficiency |
| :--- | :--- | :--- | :--- | :--- |
${currentRois.length > 0 ? currentRois.map(roi => `| ${roi.label} | ${roi.startEnergy.toFixed(1)}-${roi.endEnergy.toFixed(1)} | ${roi.netCounts.toLocaleString()} | ${roi.avgEnergy.toFixed(2)} | ${(roi.efficiency ? roi.efficiency * 100 : 0).toFixed(3)}% |`).join('\n') : '| --- | --- | --- | --- | --- |'}

---

## ${config?.includeChart ? '7' : '6'}. ANALYSIS NOTES
- Analysis performed using **RadSpectra Pro** v2.5.
- Peak search threshold set to 3.0σ.
- Efficiency correction applied using log-log linear interpolation.
- Live-time correction factor applied: ${(spec.realTime / spec.liveTime).toFixed(4)}.
- Background subtraction: ${spec.backgroundChannels ? 'Enabled (External Spectrum)' : 'Enabled (Sideband Estimation)'}.

---

*${footer}*
    `;
  };

  const performAnalysis = (spec: SpectrumData) => {
    // Initial peak search with background subtraction and live-time correction
    const foundPeaks = findPeaks(
      spec.channels, 
      spec.backgroundChannels, 
      3, 
      spec.liveTime || 1, 
      spec.realTime || spec.liveTime || 1
    );
    
    // Apply calibration
    const calibratedPeaks = foundPeaks.map(p => ({
      ...p,
      energy: channelToEnergy(
        p.channel, 
        spec.energyCalibration?.a || 0, 
        spec.energyCalibration?.b || 1, 
        spec.energyCalibration?.c || 0
      )
    }));
    
    // Identify
    const identifiedPeaks = identifyIsotopes(calibratedPeaks, isotopes);

    // Calculate Isotope Activities using real-time (since peaks are corrected)
    const isoActivities = isotopes.map(iso => 
      calculateIsotopeActivity(
        iso, 
        identifiedPeaks, 
        spec.realTime || spec.liveTime || 1, 
        spec.efficiencyCalibration || []
      )
    ).filter(act => act.activity > 0);

    return { peaks: identifiedPeaks, activities: isoActivities };
  };

  const runAnalysis = (spec: SpectrumData) => {
    setIsAnalyzing(true);
    try {
      const { peaks: identifiedPeaks, activities: isoActivities } = performAnalysis(spec);
      setPeaks(identifiedPeaks);
      setActivities(isoActivities);
    } catch (err) {
      console.error(err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'sample' | 'background') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (type === 'background') {
      const file = files[0];
      try {
        const data = await parseCNF(file);
        if (spectrum) {
          const updated = { ...spectrum, backgroundChannels: data.channels };
          setSpectrum(updated);
          runAnalysis(updated);
        }
      } catch (err) {
        console.error(err);
      }
      return;
    }

    // Batch process samples
    setBatchProgress({ current: 0, total: files.length });
    setIsAnalyzing(true);

    for (let i = 0; i < files.length; i++) {
      setBatchProgress({ current: i + 1, total: files.length });
      const file = files[i];
      try {
        const data = await parseCNF(file);
        const { peaks: batchPeaks, activities: batchActivities } = performAnalysis(data);
        
        // Save spectrum
        const savedSpec = await dbService.add('spectrums', data);
        
        // Generate report
        const reportContent = formatReport(data, batchPeaks, batchActivities);

        const report: Report = {
          spectrumId: savedSpec?.id || 'local',
          date: new Date().toISOString(),
          content: reportContent,
          results: [] 
        };
        await dbService.add('reports', report);

        // If it's the last one (or only one), set it as current
        if (i === files.length - 1) {
          setSpectrum(data);
          setPeaks(batchPeaks);
          setActivities(batchActivities);
        }
      } catch (err) {
        console.error(`Error processing ${file.name}:`, err);
      }
    }

    setBatchProgress(null);
    setIsAnalyzing(false);
    if (files.length > 1) {
      setActiveTab('reports');
    }
  };

  const generateReport = async () => {
    if (!spectrum) return;
    
    let chartImage = '';
    if (reportConfig.includeChart && chartRef.current) {
      chartImage = await chartRef.current.exportImage();
    }

    const currentConfig = { ...reportConfig, chartImage };
    const content = formatReport(spectrum, peaks, activities, rois, currentConfig);

    const report: Report = {
      spectrumId: spectrum.id || 'local',
      date: new Date().toISOString(),
      content,
      results: [],
      config: currentConfig
    };

    await dbService.add('reports', report);
    setActiveTab('reports');
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white p-6 overflow-hidden relative">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(59,130,246,0.1)_0%,transparent_100%)] opacity-50" />
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(#334155 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        
        <div className="relative z-10 max-w-2xl w-full text-center space-y-12">
          <div className="inline-flex items-center gap-3 px-4 py-2 bg-blue-500/10 border border-blue-500/20 rounded-full text-blue-400 text-xs font-bold uppercase tracking-[0.2em] animate-pulse">
            <Activity className="w-4 h-4" />
            <span>Next-Gen Radiometric Analysis</span>
          </div>
          
          <div className="space-y-4">
            <h1 className="text-8xl font-black tracking-tighter bg-clip-text text-transparent bg-gradient-to-b from-white to-slate-500">
              RADSPECTRA<span className="text-blue-500">PRO</span>
            </h1>
            <p className="text-lg text-slate-400 max-w-lg mx-auto leading-relaxed font-medium">
              Advanced spectroscopy platform for high-precision peak identification, 
              radioactivity calculations, and professional reporting.
            </p>
          </div>

          <div className="flex flex-col items-center gap-6">
            <button 
              onClick={handleLogin}
              disabled={isLoggingIn}
              className={cn(
                "group relative px-10 py-5 bg-white text-slate-950 rounded-2xl font-black text-xl hover:scale-105 transition-all shadow-[0_0_50px_rgba(255,255,255,0.15)] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed",
              )}
            >
              {isLoggingIn ? 'CONNECTING...' : 'INITIALIZE SYSTEM'}
            </button>
            
            <div className="flex items-center gap-8 text-slate-600">
              <div className="flex flex-col items-center gap-1">
                <Database className="w-5 h-5" />
                <span className="text-[10px] font-bold uppercase tracking-widest">Cloud Sync</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <ShieldAlert className="w-5 h-5" />
                <span className="text-[10px] font-bold uppercase tracking-widest">Secure Auth</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Activity className="w-5 h-5" />
                <span className="text-[10px] font-bold uppercase tracking-widest">Real-time</span>
              </div>
            </div>
          </div>

          {loginError && (
            <div className="max-w-md mx-auto p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-sm space-y-3 glass-panel">
              <p>{loginError}</p>
              {loginError.includes('popup-blocked') && (
                <button 
                  onClick={handleLoginRedirect}
                  className="w-full py-2 bg-rose-500 text-white rounded-lg font-bold hover:bg-rose-600 transition-colors"
                >
                  Try Redirect Method
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-950 flex text-slate-200">
        {/* Sidebar */}
        <aside className="w-72 bg-slate-900/50 border-r border-slate-800/50 flex flex-col backdrop-blur-xl">
          <div className="p-8 flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-900/20">
              <Activity className="w-7 h-7 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="font-black text-xl tracking-tighter text-white leading-none">RADSPECTRA</span>
              <span className="text-[10px] font-bold text-blue-500 uppercase tracking-[0.3em] mt-1">SYSTEM v4.0</span>
            </div>
          </div>

          <nav className="flex-1 px-4 space-y-1.5 mt-4">
            {[
              { id: 'spectrum', icon: Activity, label: 'Spectrum Viewer' },
              { id: 'calibration', icon: Settings, label: 'Calibration' },
              { id: 'isotopes', icon: Database, label: 'Isotope Library' },
              { id: 'reports', icon: FileText, label: 'Reports' },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as Tab)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3.5 rounded-xl font-bold text-sm transition-all group relative overflow-hidden",
                  activeTab === item.id 
                    ? "bg-blue-600 text-white shadow-lg shadow-blue-900/20" 
                    : "text-slate-500 hover:bg-slate-800/50 hover:text-slate-200"
                )}
              >
                <item.icon className={cn("w-5 h-5 transition-transform group-hover:scale-110", activeTab === item.id ? "text-white" : "text-slate-500")} />
                {item.label}
                {activeTab === item.id && (
                  <div className="absolute right-0 top-0 bottom-0 w-1 bg-white/20" />
                )}
              </button>
            ))}
          </nav>

          <div className="p-6">
            <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl flex items-center gap-3 shadow-inner">
              <img src={user.photoURL || ''} className="w-10 h-10 rounded-xl border border-slate-700 shadow-sm" />
              <div className="flex-1 overflow-hidden">
                <div className="font-bold text-xs text-white truncate">{user.displayName}</div>
                <div className="text-[10px] text-slate-500 truncate font-mono">{user.email}</div>
              </div>
              <button onClick={() => signOut(auth)} className="text-slate-600 hover:text-rose-500 transition-colors p-1">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden relative">
          <header className="h-20 bg-slate-950/50 border-b border-slate-800/50 px-8 flex items-center justify-between backdrop-blur-md z-20">
            <div className="flex items-center gap-3">
              <span className="status-label">Navigation</span>
              <ChevronRight className="w-3 h-3 text-slate-700" />
              <span className="text-sm font-black text-white uppercase tracking-widest">{activeTab}</span>
            </div>
            
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-800 hover:text-white transition-all active:scale-95">
                <ShieldAlert className="w-4 h-4" />
                <span>BG Data</span>
                <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'background')} accept=".cnf,.csv,.json" />
              </label>
              <label className="flex items-center gap-2 px-4 py-2 bg-slate-900 border border-slate-800 text-slate-400 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-slate-800 hover:text-white transition-all active:scale-95">
                <Database className="w-4 h-4" />
                <span>Batch Dir</span>
                <input 
                  type="file" 
                  className="hidden" 
                  onChange={(e) => handleFileUpload(e, 'sample')} 
                  accept=".cnf,.csv,.json" 
                  {...({ webkitdirectory: "", directory: "" } as any)} 
                />
              </label>
              <label className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer hover:bg-blue-500 transition-all shadow-lg shadow-blue-900/20 active:scale-95">
                <Upload className="w-4 h-4" />
                <span>Load Sample(s)</span>
                <input 
                  type="file" 
                  className="hidden" 
                  onChange={(e) => handleFileUpload(e, 'sample')} 
                  accept=".cnf,.csv,.json" 
                  multiple 
                />
              </label>
              {spectrum && (
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setShowReportConfig(true)}
                    className="p-2 bg-slate-900 border border-slate-800 text-slate-400 rounded-xl hover:bg-slate-800 hover:text-white transition-all"
                    title="Report Settings"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={generateReport}
                    className="px-4 py-2 bg-slate-100 text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-white transition-all active:scale-95"
                  >
                    Export Report
                  </button>
                </div>
              )}
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-8 relative z-10">
            {showReportConfig && (
              <ReportConfigModal 
                config={reportConfig}
                onUpdate={setReportConfig}
                onClose={() => setShowReportConfig(false)}
              />
            )}
            {batchProgress && (
              <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xl z-[100] flex items-center justify-center p-6">
                <div className="max-w-md w-full glass-panel p-10 text-center space-y-8 animate-in fade-in zoom-in duration-300">
                  <div className="relative w-24 h-24 mx-auto">
                    <div className="absolute inset-0 border-4 border-slate-800 rounded-full" />
                    <div 
                      className="absolute inset-0 border-4 border-blue-500 rounded-full transition-all duration-500"
                      style={{ 
                        clipPath: `inset(0 0 0 0)`,
                        transform: `rotate(${(batchProgress.current / batchProgress.total) * 360}deg)`,
                        borderRightColor: 'transparent',
                        borderBottomColor: 'transparent',
                        borderLeftColor: 'transparent'
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-2xl font-black text-white">{Math.round((batchProgress.current / batchProgress.total) * 100)}%</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-black text-white uppercase tracking-tighter">Batch Processing</h3>
                    <p className="text-sm text-slate-500 font-mono">
                      Processing file {batchProgress.current} of {batchProgress.total}
                    </p>
                  </div>
                  <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
                    <div 
                      className="h-full bg-blue-600 transition-all duration-500 shadow-[0_0_20px_rgba(37,99,235,0.5)]"
                      style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
            {activeTab === 'spectrum' && (
              <div className="space-y-8 h-full flex flex-col">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h2 className="text-3xl font-black text-white tracking-tighter">SPECTRUM ANALYSIS</h2>
                    <p className="text-xs text-slate-500 font-medium uppercase tracking-[0.2em]">Real-time peak detection & identification</p>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 shadow-sm">
                      <Filter className="w-4 h-4 text-slate-500" />
                      <select 
                        value={peakFilter}
                        onChange={(e) => {
                          setPeakFilter(e.target.value as any);
                          setSelectedPeakIndex(undefined);
                        }}
                        className="text-[10px] font-black text-slate-300 bg-transparent focus:outline-none cursor-pointer uppercase tracking-widest"
                      >
                        <option value="all">All Peaks</option>
                        <option value="identified">Identified Only</option>
                        <option value="unidentified">Unidentified Only</option>
                        <option value="no-background">Hide Background</option>
                      </select>
                    </div>
                    
                    <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-1 shadow-sm">
                      <button 
                        onClick={handlePrevPeak}
                        disabled={filteredPeaks.length === 0}
                        className="p-2 hover:bg-slate-800 rounded-lg text-slate-500 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <div className="px-4 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] border-x border-slate-800 data-value">
                        PEAK {selectedPeakIndex !== undefined ? selectedPeakIndex + 1 : 0} <span className="text-slate-700 mx-1">/</span> {filteredPeaks.length}
                      </div>
                      <button 
                        onClick={handleNextPeak}
                        disabled={filteredPeaks.length === 0}
                        className="p-2 hover:bg-slate-800 rounded-lg text-slate-500 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                    
                    <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 shadow-sm">
                      <span className="status-label">BG Overlay</span>
                      <button 
                        onClick={() => setShowBackground(!showBackground)}
                        className={cn(
                          "relative inline-flex h-5 w-10 items-center rounded-full transition-colors focus:outline-none",
                          showBackground ? "bg-emerald-500" : "bg-slate-700"
                        )}
                      >
                        <span
                          className={cn(
                            "inline-block h-3 w-3 transform rounded-full bg-white transition-transform",
                            showBackground ? "translate-x-6" : "translate-x-1"
                          )}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                {spectrum ? (
                  <div className="space-y-8 flex-1 flex flex-col">
                    <div className="flex-1 min-h-[500px] glass-panel rounded-3xl overflow-hidden">
                      <SpectrumChart 
                        ref={chartRef}
                        data={spectrum.channels} 
                        backgroundData={showBackground ? spectrum.backgroundChannels : undefined}
                        energyCalibration={spectrum.energyCalibration}
                        peaks={filteredPeaks}
                        rois={rois}
                        selectedPeakIndex={selectedPeakIndex}
                        onPeakSelect={(idx) => setSelectedPeakIndex(idx)}
                        onROIAdd={handleROIAdd}
                        onROIDelete={handleROIDelete}
                      />
                    </div>
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                      <div className={cn("glass-panel p-8 rounded-3xl transition-all duration-500", selectedPeak ? "xl:col-span-2" : "xl:col-span-3")}>
                        <PeakTable 
                          peaks={filteredPeaks} 
                          activities={activities}
                          rois={rois}
                          selectedIndex={selectedPeakIndex}
                          onSelect={setSelectedPeakIndex}
                          onDelete={(idx) => {
                            const peakToDelete = filteredPeaks[idx];
                            const originalIdx = peaks.findIndex(p => p.channel === peakToDelete.channel);
                            if (originalIdx !== -1) {
                              const newPeaks = [...peaks];
                              newPeaks.splice(originalIdx, 1);
                              setPeaks(newPeaks);
                              setSelectedPeakIndex(undefined);
                            }
                          }}
                          onROIDelete={handleROIDelete}
                        />
                      </div>
                      {selectedPeak && (
                        <div className="xl:col-span-1">
                          <PeakDetail 
                            peak={selectedPeak}
                            isotope={selectedIsotope}
                            onClose={() => setSelectedPeakIndex(undefined)}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 glass-panel rounded-[3rem] border-dashed border-2 border-slate-800/50">
                    <div className="w-24 h-24 bg-slate-900/50 rounded-[2rem] flex items-center justify-center border border-slate-800 shadow-inner">
                      <Activity className="w-12 h-12 text-slate-700 animate-pulse" />
                    </div>
                    <div className="space-y-2">
                      <h2 className="text-2xl font-black text-white tracking-tight">SYSTEM READY</h2>
                      <p className="text-slate-500 font-medium max-w-xs mx-auto">Upload a spectrum file (CNF, CSV) to initialize analysis engine</p>
                    </div>
                    <label className="px-8 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest cursor-pointer hover:bg-blue-500 transition-all shadow-xl shadow-blue-900/20 active:scale-95">
                      LOAD DATASET
                      <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'sample')} accept=".cnf,.csv,.json" />
                    </label>
                  </div>
                )}
              </div>
            )}
            {activeTab === 'calibration' && spectrum && (
              <CalibrationEditor 
                energy={spectrum.energyCalibration || { a: 0, b: 1, c: 0 }}
                fwhm={spectrum.fwhmCalibration || { a: 1.5, b: 0.002 }}
                efficiency={spectrum.efficiencyCalibration || []}
                onUpdateEnergy={(e) => setSpectrum({ ...spectrum, energyCalibration: e })}
                onUpdateFWHM={(f) => setSpectrum({ ...spectrum, fwhmCalibration: f })}
                onUpdateEfficiency={(eff) => setSpectrum({ ...spectrum, efficiencyCalibration: eff })}
              />
            )}

            {activeTab === 'isotopes' && (
              <IsotopeLibrary 
                isotopes={isotopes}
                onAdd={(iso) => dbService.add('isotopes', iso)}
                onDelete={(id) => dbService.delete('isotopes', id)}
              />
            )}

            {activeTab === 'reports' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 h-full">
                <div className="lg:col-span-1 space-y-6 overflow-y-auto pr-2 custom-scrollbar">
                  <span className="status-label">Archive Registry</span>
                  <div className="space-y-3">
                    {reports.map((report, index) => (
                      <button 
                        key={report.id || index}
                        onClick={() => setSelectedReportIndex(index)}
                        className={cn(
                          "w-full p-5 bg-slate-900/30 border rounded-2xl text-left transition-all group relative overflow-hidden",
                          selectedReportIndex === index ? "border-blue-500 bg-blue-500/5" : "border-slate-800/50 hover:border-blue-500/50"
                        )}
                      >
                        <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/5 blur-2xl -mr-8 -mt-8" />
                        <div className="font-black text-slate-200 uppercase tracking-widest group-hover:text-blue-400 transition-colors relative z-10">
                          Report {new Date(report.date).toLocaleDateString()}
                        </div>
                        <div className="text-[10px] text-slate-600 font-mono mt-1 relative z-10">ID: {report.spectrumId.substring(0, 12)}...</div>
                      </button>
                    ))}
                    {reports.length === 0 && (
                      <div className="p-8 text-center border-2 border-dashed border-slate-800 rounded-2xl">
                        <p className="text-[10px] font-black text-slate-700 uppercase tracking-widest">No Records Found</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className="lg:col-span-2">
                  {reports.length > 0 ? (
                    <ReportViewer 
                      report={reports[selectedReportIndex] || reports[0]}
                      className="h-full"
                    />
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-700 bg-slate-900/20 rounded-[3rem] border-2 border-dashed border-slate-800/50">
                      <div className="w-20 h-20 bg-slate-900/50 rounded-3xl flex items-center justify-center border border-slate-800 mb-6">
                        <FileText className="w-10 h-10 opacity-20" />
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-[0.3em]">Awaiting Generation</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  );
}
