import React from 'react';
import { Peak, IsotopeActivity, ROI } from '../types';
import { cn } from '../lib/utils';
import { AlertCircle, CheckCircle2, Target, Trash2, Activity, Download } from 'lucide-react';

interface PeakTableProps {
  peaks: Peak[];
  activities?: IsotopeActivity[];
  rois?: ROI[];
  selectedIndex?: number;
  onSelect?: (index: number) => void;
  onDelete?: (index: number) => void;
  onROIDelete?: (id: string) => void;
  className?: string;
}

export const PeakTable: React.FC<PeakTableProps> = ({ 
  peaks, 
  activities = [],
  rois = [],
  selectedIndex,
  onSelect,
  onDelete,
  onROIDelete,
  className 
}) => {
  // Group peaks by isotope
  const groupedPeaks = peaks.reduce((acc, peak) => {
    const key = peak.isotope || 'Unidentified';
    if (!acc[key]) acc[key] = [];
    acc[key].push(peak);
    return acc;
  }, {} as Record<string, Peak[]>);
  
  const exportCSV = () => {
    const headers = ['Channel', 'Energy (keV)', 'Net Area', 'FWHM', 'Isotope', 'Uncertainty'];
    const rows = peaks.map(p => [
      p.channel.toFixed(2),
      p.energy.toFixed(2),
      p.netArea.toFixed(0),
      p.fwhm.toFixed(2),
      p.isotope || 'Unidentified',
      p.uncertainty.toFixed(2)
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `peaks_export_${new Date().getTime()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={cn("space-y-10", className)}>
      {/* Activity Summary */}
      {activities.length > 0 && (
        <div className="space-y-4">
          <span className="status-label">Quantification Results</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activities.map((act, i) => (
              <div key={i} className="p-5 bg-slate-900/50 border border-slate-800 rounded-2xl shadow-inner group hover:border-blue-500/50 transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-[10px] font-black text-blue-500 uppercase tracking-[0.2em]">{act.isotope}</div>
                  <Activity className="w-3 h-3 text-slate-700 group-hover:text-blue-500 transition-colors" />
                </div>
                <div className="text-3xl font-black text-white tracking-tighter data-value">
                  {act.activity.toExponential(2)} <span className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Bq</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-2 font-mono flex items-center gap-2">
                  <span className="text-slate-700">UNCERTAINTY</span>
                  <span className="text-slate-400">± {act.uncertainty.toExponential(1)} Bq</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Detailed Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="status-label">Peak Identification Matrix</span>
          <button 
            onClick={exportCSV}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-700 hover:text-white transition-all active:scale-95 shadow-lg shadow-black/20"
          >
            <Download className="w-3.5 h-3.5" />
            Export Peaks CSV
          </button>
        </div>
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/30">
        <table className="min-w-full divide-y divide-slate-800/50">
          <thead className="bg-slate-900/80">
            <tr>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] w-16">Src</th>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Energy (keV)</th>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Net Area</th>
              <th className="px-6 py-4 text-left text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">FWHM</th>
              <th className="px-6 py-4 text-right text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {Object.entries(groupedPeaks).map(([isotope, isotopePeaks]) => (
              <React.Fragment key={isotope}>
                <tr className="bg-slate-800/20">
                  <td colSpan={5} className="px-6 py-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-1 h-3 rounded-full",
                          isotope === 'Unidentified' ? "bg-slate-700" : "bg-blue-500"
                        )} />
                        <span className="text-[11px] font-black text-white uppercase tracking-[0.15em]">
                          {isotope}
                        </span>
                      </div>
                      <span className="text-[9px] font-black text-slate-500 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 uppercase tracking-widest">
                        {isotopePeaks.length} {isotopePeaks.length === 1 ? 'Peak' : 'Peaks'}
                      </span>
                    </div>
                  </td>
                </tr>
                {isotopePeaks.map((peak) => {
                  const originalIndex = peaks.indexOf(peak);
                  const isSelected = originalIndex === selectedIndex;
                  
                  return (
                    <tr 
                      key={originalIndex} 
                      onClick={() => onSelect && onSelect(originalIndex)}
                      className={cn(
                        "cursor-pointer transition-all group",
                        isSelected ? "bg-blue-600/10" : "hover:bg-slate-800/30"
                      )}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        {peak.isBackground ? (
                          <div className="w-5 h-5 rounded-lg bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                            <AlertCircle className="w-3 h-3 text-amber-500" />
                          </div>
                        ) : (
                          <div className="w-5 h-5 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-300 font-mono font-bold tracking-tight">
                        {peak.energy.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400 font-mono">
                        {peak.netArea.toFixed(0)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 font-mono">
                        {peak.fwhm.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete && onDelete(originalIndex);
                          }}
                          className="text-slate-700 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100 text-[10px] font-black uppercase tracking-widest"
                        >
                          Purge
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>

      {/* ROI Section */}
      {rois.length > 0 && (
        <div className="space-y-4">
          <span className="status-label">Region of Interest Analysis</span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rois.map(roi => (
              <div key={roi.id} className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 shadow-sm hover:border-slate-700 transition-all relative group overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-[60px] -mr-16 -mt-16" />
                
                <div className="flex items-center justify-between mb-6 relative z-10">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-slate-800 rounded-xl flex items-center justify-center border border-slate-700 shadow-inner">
                      <Target className="w-5 h-5 text-blue-500" />
                    </div>
                    <div>
                      <div className="text-xs font-black text-white uppercase tracking-widest">{roi.label}</div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        {roi.startEnergy.toFixed(1)} <span className="text-slate-700 mx-1">→</span> {roi.endEnergy.toFixed(1)} keV
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => onROIDelete && onROIDelete(roi.id)}
                    className="p-2 text-slate-700 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="grid grid-cols-3 gap-6 border-t border-slate-800/50 pt-5 relative z-10">
                  <div className="space-y-1">
                    <div className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Total</div>
                    <div className="text-xs font-mono font-bold text-slate-300">{roi.totalCounts.toLocaleString()}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Net</div>
                    <div className="text-xs font-mono font-bold text-emerald-500">{roi.netCounts.toLocaleString()}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Centroid</div>
                    <div className="text-xs font-mono font-bold text-slate-300">{roi.avgEnergy.toFixed(1)} keV</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Std Dev (σ)</div>
                    <div className="text-xs font-mono font-bold text-slate-400">{roi.stdDev?.toFixed(1)}</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Efficiency (ε)</div>
                    <div className="text-xs font-mono font-bold text-blue-400">{(roi.efficiency ? roi.efficiency * 100 : 0).toFixed(3)}%</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Isotopes</div>
                    <div className="text-[10px] font-bold text-slate-300 truncate max-w-[100px]">
                      {roi.identifiedIsotopes && roi.identifiedIsotopes.length > 0 
                        ? roi.identifiedIsotopes.join(', ') 
                        : 'None'}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};
