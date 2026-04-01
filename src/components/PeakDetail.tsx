import React from 'react';
import { Peak, Isotope } from '../types';
import { cn } from '../lib/utils';
import { Activity, ShieldAlert, Zap, Info, Target, Hash } from 'lucide-react';

interface PeakDetailProps {
  peak: Peak;
  isotope?: Isotope;
  onClose: () => void;
  className?: string;
}

export const PeakDetail: React.FC<PeakDetailProps> = ({ peak, isotope, onClose, className }) => {
  const relativeUncertainty = (peak.uncertainty / peak.netArea) * 100;

  return (
    <div className={cn("flex flex-col bg-slate-900/80 border border-slate-800 rounded-3xl backdrop-blur-2xl overflow-hidden shadow-2xl animate-in fade-in slide-in-from-right-4 duration-300", className)}>
      <div className="flex items-center justify-between px-6 py-4 bg-slate-900/50 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center border border-blue-500/20">
            <Target className="w-4 h-4 text-blue-500" />
          </div>
          <h3 className="text-xs font-black text-white uppercase tracking-widest">Peak Analysis Detail</h3>
        </div>
        <button 
          onClick={onClose}
          className="text-slate-500 hover:text-white transition-colors text-[10px] font-black uppercase tracking-widest"
        >
          Close
        </button>
      </div>

      <div className="p-6 space-y-6">
        {/* Primary Metric */}
        <div className="flex flex-col items-center text-center py-4 bg-slate-950/50 rounded-2xl border border-slate-800/50 relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-32 bg-blue-500/5 blur-3xl rounded-full" />
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] mb-1 relative z-10">Energy Center</span>
          <div className="text-4xl font-black text-white tracking-tighter relative z-10">
            {peak.energy.toFixed(2)} <span className="text-lg text-blue-500 ml-1">keV</span>
          </div>
          <div className="mt-2 px-3 py-1 bg-slate-900 border border-slate-800 rounded-full text-[9px] font-mono text-slate-400 relative z-10">
            Channel: {peak.channel.toFixed(1)}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl space-y-1">
            <div className="flex items-center gap-2 text-slate-500">
              <Zap className="w-3 h-3" />
              <span className="text-[9px] font-black uppercase tracking-widest">Net Area</span>
            </div>
            <div className="text-lg font-black text-white data-value">{peak.netArea.toLocaleString()}</div>
            <div className="text-[9px] text-slate-600 font-mono">Counts</div>
          </div>
          <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl space-y-1">
            <div className="flex items-center gap-2 text-slate-500">
              <ShieldAlert className="w-3 h-3" />
              <span className="text-[9px] font-black uppercase tracking-widest">Uncertainty</span>
            </div>
            <div className="text-lg font-black text-rose-500 data-value">±{peak.uncertainty.toFixed(1)}</div>
            <div className="text-[9px] text-rose-500/50 font-mono">{relativeUncertainty.toFixed(2)}% Rel.</div>
          </div>
          <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl space-y-1">
            <div className="flex items-center gap-2 text-slate-500">
              <Activity className="w-3 h-3" />
              <span className="text-[9px] font-black uppercase tracking-widest">Background</span>
            </div>
            <div className="text-lg font-black text-slate-300 data-value">{peak.background.toLocaleString()}</div>
            <div className="text-[9px] text-slate-600 font-mono">Baseline</div>
          </div>
          <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl space-y-1">
            <div className="flex items-center gap-2 text-slate-500">
              <Hash className="w-3 h-3" />
              <span className="text-[9px] font-black uppercase tracking-widest">FWHM</span>
            </div>
            <div className="text-lg font-black text-slate-300 data-value">{peak.fwhm.toFixed(2)}</div>
            <div className="text-[9px] text-slate-600 font-mono">Channels</div>
          </div>
        </div>

        {/* Isotope Info */}
        <div className="space-y-3">
          <span className="status-label">Isotope Identification</span>
          {peak.isotope ? (
            <div className="p-4 bg-blue-500/5 border border-blue-500/20 rounded-2xl flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-500/10 rounded-xl flex items-center justify-center border border-blue-500/20">
                <span className="text-sm font-black text-blue-500">{peak.isotope.substring(0, 2).toUpperCase()}</span>
              </div>
              <div className="flex-1">
                <div className="text-sm font-black text-white uppercase tracking-widest">{peak.isotope}</div>
                {isotope && (
                  <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                    T½: {isotope.halfLife.toExponential(2)}s
                  </div>
                )}
              </div>
              <div className="px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded text-[9px] font-black text-emerald-500 uppercase tracking-widest">
                Match Confirmed
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-950 border border-slate-800 border-dashed rounded-2xl flex items-center gap-3 text-slate-600">
              <Info className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">No Isotope Match Detected</span>
            </div>
          )}
        </div>
      </div>

      <div className="px-6 py-4 bg-slate-950/50 border-t border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={cn("w-2 h-2 rounded-full animate-pulse", peak.isBackground ? "bg-slate-700" : "bg-emerald-500")} />
          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
            {peak.isBackground ? "Background Peak" : "Sample Peak"}
          </span>
        </div>
        <div className="text-[9px] text-slate-700 font-mono uppercase tracking-tighter">
          Analysis Engine v4.0
        </div>
      </div>
    </div>
  );
};
