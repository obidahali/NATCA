import React, { useState, useMemo } from 'react';
import { Isotope } from '../types';
import { cn } from '../lib/utils';
import { Plus, Trash2, Search, Database, Calendar, Activity as ActivityIcon } from 'lucide-react';

interface IsotopeLibraryProps {
  isotopes: Isotope[];
  onAdd: (isotope: Isotope) => void;
  onDelete: (id: string) => void;
  className?: string;
}

const DecayCurve: React.FC<{ isotope: Isotope }> = ({ isotope }) => {
  const points = 50;
  const halfLivesToShow = 5;
  const now = new Date();
  const refDate = isotope.referenceDate ? new Date(isotope.referenceDate) : now;
  const elapsedSeconds = (now.getTime() - refDate.getTime()) / 1000;
  const lambda = Math.log(2) / isotope.halfLife;

  // Generate curve points
  const curvePoints = useMemo(() => {
    const pts = [];
    const totalDuration = isotope.halfLife * halfLivesToShow;
    const step = totalDuration / points;
    
    for (let i = 0; i <= points; i++) {
      const t = i * step;
      const val = Math.exp(-lambda * t) * 100;
      pts.push({ t, val });
    }
    return pts;
  }, [isotope.halfLife, lambda]);

  const currentActivityPercent = Math.exp(-lambda * elapsedSeconds) * 100;
  const isExpired = currentActivityPercent < 0.1;

  // SVG dimensions
  const width = 120;
  const height = 40;
  const padding = 4;

  const getX = (t: number) => (t / (isotope.halfLife * halfLivesToShow)) * (width - 2 * padding) + padding;
  const getY = (val: number) => height - ((val / 100) * (height - 2 * padding) + padding);

  const pathData = curvePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(p.t)} ${getY(p.val)}`).join(' ');

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="relative group/curve">
        <svg width={width} height={height} className="overflow-visible">
          {/* Background grid */}
          <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="currentColor" strokeWidth="0.5" className="text-slate-800" />
          <line x1={padding} y1={padding} x2={padding} y2={height - padding} stroke="currentColor" strokeWidth="0.5" className="text-slate-800" />
          
          {/* Decay Path */}
          <path 
            d={pathData} 
            fill="none" 
            stroke="currentColor" 
            strokeWidth="1.5" 
            className={cn(isExpired ? "text-rose-500/50" : "text-blue-500/50")} 
          />
          
          {/* Current Position Marker */}
          {elapsedSeconds >= 0 && elapsedSeconds <= isotope.halfLife * halfLivesToShow && (
            <circle 
              cx={getX(elapsedSeconds)} 
              cy={getY(currentActivityPercent)} 
              r="3" 
              className={cn("fill-white shadow-sm", isExpired ? "text-rose-500" : "text-blue-500")}
              stroke="currentColor"
              strokeWidth="1"
            />
          )}
        </svg>
        
        {/* Tooltip-like info */}
        <div className="absolute -top-8 right-0 opacity-0 group-hover/curve:opacity-100 transition-opacity bg-slate-950 border border-slate-800 px-2 py-1 rounded text-[8px] font-mono whitespace-nowrap z-20">
          Remaining: {currentActivityPercent.toFixed(2)}%
        </div>
      </div>
      <div className={cn(
        "text-[9px] font-black uppercase tracking-tighter px-1.5 py-0.5 rounded border",
        isExpired ? "bg-rose-500/10 text-rose-500 border-rose-500/20" : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
      )}>
        {currentActivityPercent.toFixed(1)}% ACT
      </div>
    </div>
  );
};

export const IsotopeLibrary: React.FC<IsotopeLibraryProps> = ({ isotopes, onAdd, onDelete, className }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [newIsotope, setNewIsotope] = useState<Isotope>({
    name: '',
    halfLife: 0,
    lines: [{ energy: 0, intensity: 0 }],
    referenceDate: new Date().toISOString().split('T')[0],
    initialActivity: 100
  });

  const filteredIsotopes = isotopes.filter(iso => {
    const nameMatch = iso.name.toLowerCase().includes(searchTerm.toLowerCase());
    const energyMatch = iso.lines.some(line => line.energy.toString().includes(searchTerm));
    return nameMatch || energyMatch;
  });

  const handleAddLine = () => {
    setNewIsotope({
      ...newIsotope,
      lines: [...newIsotope.lines, { energy: 0, intensity: 0 }]
    });
  };

  const handleRemoveLine = (index: number) => {
    const newLines = [...newIsotope.lines];
    newLines.splice(index, 1);
    setNewIsotope({ ...newIsotope, lines: newLines });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newIsotope.name && newIsotope.halfLife > 0) {
      onAdd(newIsotope);
      setNewIsotope({ 
        name: '', 
        halfLife: 0, 
        lines: [{ energy: 0, intensity: 0 }],
        referenceDate: new Date().toISOString().split('T')[0],
        initialActivity: 100
      });
    }
  };

  return (
    <div className={cn("flex flex-col bg-slate-900/50 border border-slate-800 rounded-3xl backdrop-blur-xl overflow-hidden", className)}>
      <div className="flex items-center gap-4 px-8 py-6 bg-slate-900/80 border-b border-slate-800">
        <div className="w-10 h-10 bg-blue-500/10 rounded-xl flex items-center justify-center border border-blue-500/20">
          <Database className="w-5 h-5 text-blue-500" />
        </div>
        <div>
          <h2 className="text-sm font-black text-white uppercase tracking-widest">Isotope Library</h2>
          <p className="text-[10px] text-slate-500 font-mono uppercase tracking-tighter mt-0.5">Reference spectroscopic database</p>
        </div>
      </div>

      <div className="p-8 space-y-8">
        {/* Search */}
        <div className="relative group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-blue-500 transition-colors" />
          <input 
            type="text" 
            placeholder="Search isotopes by identifier..." 
            className="w-full pl-12 pr-6 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-sm text-slate-300 font-mono focus:border-blue-500/50 focus:ring-0 transition-all placeholder:text-slate-700"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Add New */}
        <form onSubmit={handleSubmit} className="p-6 bg-slate-950 border border-slate-800 rounded-2xl space-y-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-[60px] -mr-16 -mt-16" />
          
          <div className="flex items-center justify-between relative z-10">
            <span className="status-label !text-blue-500">Append New Isotope</span>
          </div>

          <div className="grid grid-cols-2 gap-4 relative z-10">
            <div className="space-y-1.5">
              <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Identifier</span>
              <input 
                type="text" 
                placeholder="e.g. Cs-137" 
                className="w-full px-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-300 font-mono focus:border-blue-500/50 outline-none"
                value={newIsotope.name}
                onChange={(e) => setNewIsotope({ ...newIsotope, name: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Half-life (s)</span>
              <input 
                type="number" 
                placeholder="Seconds" 
                className="w-full px-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm text-slate-300 font-mono focus:border-blue-500/50 outline-none"
                value={newIsotope.halfLife || ''}
                onChange={(e) => setNewIsotope({ ...newIsotope, halfLife: parseFloat(e.target.value) })}
              />
            </div>
            <div className="space-y-1.5">
              <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Ref Date</span>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-600" />
                <input 
                  type="date" 
                  className="w-full pl-8 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-300 font-mono focus:border-blue-500/50 outline-none"
                  value={newIsotope.referenceDate}
                  onChange={(e) => setNewIsotope({ ...newIsotope, referenceDate: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Init Activity</span>
              <div className="relative">
                <ActivityIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-600" />
                <input 
                  type="number" 
                  className="w-full pl-8 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-300 font-mono focus:border-blue-500/50 outline-none"
                  value={newIsotope.initialActivity}
                  onChange={(e) => setNewIsotope({ ...newIsotope, initialActivity: parseFloat(e.target.value) })}
                />
              </div>
            </div>
          </div>
          
          <div className="space-y-3 relative z-10">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Spectral Lines</span>
              <button type="button" onClick={handleAddLine} className="text-[10px] font-black text-blue-500 hover:text-blue-400 flex items-center gap-1.5 transition-colors">
                <Plus className="w-3 h-3" /> APPEND LINE
              </button>
            </div>
            <div className="space-y-2 max-h-[150px] overflow-y-auto pr-2 custom-scrollbar">
              {newIsotope.lines.map((line, i) => (
                <div key={i} className="flex gap-2 group/line">
                  <input 
                    type="number" 
                    placeholder="Energy (keV)" 
                    className="flex-1 px-4 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-300 font-mono focus:border-blue-500/30 outline-none"
                    value={line.energy || ''}
                    onChange={(e) => {
                      const newLines = [...newIsotope.lines];
                      newLines[i].energy = parseFloat(e.target.value);
                      setNewIsotope({ ...newIsotope, lines: newLines });
                    }}
                  />
                  <input 
                    type="number" 
                    placeholder="Intensity" 
                    step="0.001"
                    className="flex-1 px-4 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-300 font-mono focus:border-blue-500/30 outline-none"
                    value={line.intensity || ''}
                    onChange={(e) => {
                      const newLines = [...newIsotope.lines];
                      newLines[i].intensity = parseFloat(e.target.value);
                      setNewIsotope({ ...newIsotope, lines: newLines });
                    }}
                  />
                  <button type="button" onClick={() => handleRemoveLine(i)} className="p-1.5 text-slate-700 hover:text-rose-500 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
          
          <button type="submit" className="w-full py-3 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-[0.2em] hover:bg-blue-500 transition-all shadow-lg shadow-blue-900/20 relative z-10">
            Commit to Database
          </button>
        </form>

        {/* List */}
        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
          <span className="status-label">Isotope Registry</span>
          {filteredIsotopes.map((iso) => (
            <div key={iso.id} className="p-4 bg-slate-900/30 border border-slate-800/50 rounded-2xl flex items-center justify-between hover:border-slate-700 transition-all group">
              <div className="flex items-center gap-4">
                <div className="w-8 h-8 bg-slate-800 rounded-lg flex items-center justify-center text-[10px] font-black text-slate-500 group-hover:text-blue-500 transition-colors">
                  {iso.name.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="text-sm font-black text-slate-200 uppercase tracking-widest">{iso.name}</div>
                  <div className="text-[10px] text-slate-600 font-mono mt-0.5">
                    T½: {iso.halfLife.toExponential(2)}s <span className="mx-2 text-slate-800">|</span> {iso.lines.length} lines
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-6">
                <DecayCurve isotope={iso} />
                <button 
                  onClick={() => iso.id && onDelete(iso.id)}
                  className="p-2 text-slate-800 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

