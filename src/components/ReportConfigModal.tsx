import React from 'react';
import { ReportConfig } from '../types';
import { cn } from '../lib/utils';
import { X, Layout, Type, Image as ImageIcon, AlignLeft } from 'lucide-react';

interface ReportConfigModalProps {
  config: ReportConfig;
  onUpdate: (config: ReportConfig) => void;
  onClose: () => void;
}

export const ReportConfigModal: React.FC<ReportConfigModalProps> = ({ config, onUpdate, onClose }) => {
  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xl z-[100] flex items-center justify-center p-6">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-8 py-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <Layout className="w-5 h-5 text-blue-500" />
            <h2 className="text-lg font-black text-white uppercase tracking-widest">Report Configuration</h2>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-8 space-y-8">
          {/* Template Selection */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
              <Layout className="w-3 h-3" />
              <span>Report Template</span>
            </div>
            <div className="grid grid-cols-3 gap-4">
              {(['standard', 'academic', 'compact'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => onUpdate({ ...config, template: t })}
                  className={cn(
                    "px-4 py-3 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-all",
                    config.template === t 
                      ? "bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-900/20" 
                      : "bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700"
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Header/Footer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                <Type className="w-3 h-3" />
                <span>Custom Header</span>
              </div>
              <input 
                type="text"
                value={config.header}
                onChange={(e) => onUpdate({ ...config, header: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-300 focus:border-blue-500/50 transition-all"
                placeholder="e.g. Lab Analysis Report"
              />
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                <AlignLeft className="w-3 h-3" />
                <span>Custom Footer</span>
              </div>
              <input 
                type="text"
                value={config.footer}
                onChange={(e) => onUpdate({ ...config, footer: e.target.value })}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-slate-300 focus:border-blue-500/50 transition-all"
                placeholder="e.g. Confidential"
              />
            </div>
          </div>

          {/* Chart Toggle */}
          <div className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800 rounded-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-500/10 rounded-xl flex items-center justify-center border border-blue-500/20">
                <ImageIcon className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <div className="text-xs font-black text-white uppercase tracking-widest">Embed Spectrum Chart</div>
                <div className="text-[10px] text-slate-500 font-mono mt-0.5">Include marked peaks and ROIs</div>
              </div>
            </div>
            <button 
              onClick={() => onUpdate({ ...config, includeChart: !config.includeChart })}
              className={cn(
                "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
                config.includeChart ? "bg-blue-600" : "bg-slate-800"
              )}
            >
              <span className={cn(
                "inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                config.includeChart ? "translate-x-6" : "translate-x-1"
              )} />
            </button>
          </div>
        </div>

        <div className="px-8 py-6 bg-slate-950/50 border-t border-slate-800 flex justify-end">
          <button 
            onClick={onClose}
            className="px-8 py-3 bg-blue-600 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-blue-500 transition-all shadow-lg shadow-blue-900/20"
          >
            Apply Settings
          </button>
        </div>
      </div>
    </div>
  );
};
