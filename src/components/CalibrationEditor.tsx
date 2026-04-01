import React from 'react';
import { EnergyCalibration, FWHMCalibration, EfficiencyPoint } from '../types';
import { cn } from '../lib/utils';
import { Settings, Zap, Activity, Trash2, Download } from 'lucide-react';

interface CalibrationEditorProps {
  energy: EnergyCalibration;
  fwhm: FWHMCalibration;
  efficiency: EfficiencyPoint[];
  onUpdateEnergy: (e: EnergyCalibration) => void;
  onUpdateFWHM: (f: FWHMCalibration) => void;
  onUpdateEfficiency: (eff: EfficiencyPoint[]) => void;
  className?: string;
}

export const CalibrationEditor: React.FC<CalibrationEditorProps> = ({ 
  energy, fwhm, efficiency, 
  onUpdateEnergy, onUpdateFWHM, onUpdateEfficiency,
  className 
}) => {
  const handleExport = () => {
    const data = {
      energy,
      fwhm,
      efficiency,
      exportedAt: new Date().toISOString(),
      version: "1.0"
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calibration_${new Date().getTime()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={cn("flex flex-col gap-8", className)}>
      <div className="flex items-center justify-between bg-slate-900/50 border border-slate-800 p-6 rounded-3xl backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-blue-600/10 rounded-2xl flex items-center justify-center border border-blue-600/20">
            <Settings className="w-6 h-6 text-blue-500" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white uppercase tracking-widest">Calibration Management</h2>
            <p className="text-xs text-slate-500 font-mono uppercase tracking-tighter mt-0.5">System-wide spectroscopic parameters</p>
          </div>
        </div>
        <button 
          onClick={handleExport}
          className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-blue-500 transition-all shadow-lg shadow-blue-900/20 active:scale-95"
        >
          <Download className="w-4 h-4" />
          Export Calibration
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8 bg-slate-900/50 border border-slate-800 rounded-3xl backdrop-blur-xl">
      {/* Energy Calibration */}
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-500/10 rounded-xl flex items-center justify-center border border-blue-500/20">
            <Zap className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-widest">Energy Calibration</h3>
            <p className="text-[10px] text-slate-500 font-mono uppercase tracking-tighter mt-0.5">E = a + b·ch + c·ch²</p>
          </div>
        </div>
        
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-2">
            <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest block">Offset (a)</span>
            <input 
              type="number" 
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-blue-400 font-mono focus:border-blue-500/50 focus:ring-0 transition-all"
              value={energy.a}
              onChange={(e) => onUpdateEnergy({ ...energy, a: parseFloat(e.target.value) })}
            />
          </div>
          <div className="space-y-2">
            <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest block">Slope (b)</span>
            <input 
              type="number" 
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-blue-400 font-mono focus:border-blue-500/50 focus:ring-0 transition-all"
              value={energy.b}
              onChange={(e) => onUpdateEnergy({ ...energy, b: parseFloat(e.target.value) })}
            />
          </div>
          <div className="space-y-2">
            <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest block">Quad (c)</span>
            <input 
              type="number" 
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-blue-400 font-mono focus:border-blue-500/50 focus:ring-0 transition-all"
              value={energy.c}
              onChange={(e) => onUpdateEnergy({ ...energy, c: parseFloat(e.target.value) })}
            />
          </div>
        </div>
      </div>

      {/* FWHM Calibration */}
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20">
            <Activity className="w-5 h-5 text-emerald-500" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-widest">FWHM Calibration</h3>
            <p className="text-[10px] text-slate-500 font-mono uppercase tracking-tighter mt-0.5">FWHM = a + b·E</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest block">Offset (a)</span>
            <input 
              type="number" 
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-emerald-400 font-mono focus:border-emerald-500/50 focus:ring-0 transition-all"
              value={fwhm.a}
              onChange={(e) => onUpdateFWHM({ ...fwhm, a: parseFloat(e.target.value) })}
            />
          </div>
          <div className="space-y-2">
            <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest block">Slope (b)</span>
            <input 
              type="number" 
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-emerald-400 font-mono focus:border-emerald-500/50 focus:ring-0 transition-all"
              value={fwhm.b}
              onChange={(e) => onUpdateFWHM({ ...fwhm, b: parseFloat(e.target.value) })}
            />
          </div>
        </div>
      </div>

      {/* Efficiency Points */}
      <div className="md:col-span-2 space-y-6 pt-4 border-t border-slate-800/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-slate-800 rounded-xl flex items-center justify-center border border-slate-700 shadow-inner">
            <Settings className="w-5 h-5 text-slate-400" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-widest">Efficiency Calibration Matrix</h3>
            <p className="text-[10px] text-slate-500 font-mono uppercase tracking-tighter mt-0.5">Discrete energy-efficiency pairs</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {efficiency.map((point, i) => (
            <div key={i} className="p-5 bg-slate-950 border border-slate-800 rounded-2xl space-y-4 relative group hover:border-slate-700 transition-all">
              <div className="flex justify-between items-center">
                <span className="text-[9px] font-black text-slate-700 uppercase tracking-[0.2em]">NODE {i+1}</span>
                <button 
                  onClick={() => {
                    const newEff = [...efficiency];
                    newEff.splice(i, 1);
                    onUpdateEfficiency(newEff);
                  }}
                  className="text-slate-700 hover:text-rose-500 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Energy (keV)</span>
                  <input 
                    type="number" 
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-300 font-mono"
                    value={point.energy}
                    onChange={(e) => {
                      const newEff = [...efficiency];
                      newEff[i].energy = parseFloat(e.target.value);
                      onUpdateEfficiency(newEff);
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Efficiency</span>
                  <input 
                    type="number" 
                    step="0.0001"
                    className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-300 font-mono"
                    value={point.efficiency}
                    onChange={(e) => {
                      const newEff = [...efficiency];
                      newEff[i].efficiency = parseFloat(e.target.value);
                      onUpdateEfficiency(newEff);
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
          <button 
            onClick={() => onUpdateEfficiency([...efficiency, { energy: 0, efficiency: 0 }])}
            className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-800 rounded-2xl text-slate-600 hover:border-blue-500/50 hover:text-blue-500 transition-all group"
          >
            <Plus className="w-6 h-6 mb-2 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-black uppercase tracking-widest">Append Node</span>
          </button>
        </div>
      </div>
    </div>
  </div>
);
};

const Plus = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
  </svg>
);
