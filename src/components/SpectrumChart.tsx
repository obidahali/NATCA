import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import * as d3 from 'd3';
import { cn } from '../lib/utils';
import { Peak, ROI } from '../types';
import { channelToEnergy } from '../services/physics';

interface SpectrumChartProps {
  data: number[];
  backgroundData?: number[];
  energyCalibration?: { a: number; b: number; c: number };
  peaks?: Peak[];
  rois?: ROI[];
  selectedPeakIndex?: number;
  className?: string;
  onPeakSelect?: (index: number) => void;
  onROIAdd?: (start: number, end: number) => void;
  onROIDelete?: (id: string) => void;
}

export interface SpectrumChartHandle {
  exportImage: () => Promise<string>;
}

export const SpectrumChart = forwardRef<SpectrumChartHandle, SpectrumChartProps>(({ 
  data, 
  backgroundData,
  energyCalibration, 
  peaks = [],
  rois = [],
  selectedPeakIndex,
  className,
  onPeakSelect,
  onROIAdd,
  onROIDelete
}, ref) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [showBackgroundLocal, setShowBackgroundLocal] = React.useState(true);

  useImperativeHandle(ref, () => ({
    exportImage: async () => {
      if (!svgRef.current) return '';
      
      const svg = svgRef.current;
      const serializer = new XMLSerializer();
      let source = serializer.serializeToString(svg);
      
      // Add namespaces
      if(!source.match(/^<svg[^>]+xmlns="http\:\/\/www\.w3\.org\/2000\/svg"/)){
          source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
      }
      if(!source.match(/^<svg[^>]+xmlns\:xlink="http\:\/\/www\.w3\.org\/1999\/xlink"/)){
          source = source.replace(/^<svg/, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
      }

      const svgBlob = new Blob([source], {type: 'image/svg+xml;charset=utf-8'});
      const url = URL.createObjectURL(svgBlob);
      
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = svg.clientWidth * 2; // High res
          canvas.height = svg.clientHeight * 2;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#0f172a'; // Background color
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/png'));
          }
          URL.revokeObjectURL(url);
        };
        img.src = url;
      });
    }
  }));

  useEffect(() => {
    if (!svgRef.current || !data.length) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 20, right: 30, bottom: 50, left: 70 };
    const width = svgRef.current.clientWidth - margin.left - margin.right;
    const height = svgRef.current.clientHeight - margin.top - margin.bottom;

    const g = svg.append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Scales
    const x = d3.scaleLinear()
      .domain([0, data.length - 1])
      .range([0, width]);

    const y = d3.scaleLog()
      .domain([1, d3.max(data) || 10])
      .range([height, 0]);

    // Axes
    const xAxis = d3.axisBottom(x).tickFormat(d => {
      if (energyCalibration) {
        return channelToEnergy(d as number, energyCalibration.a, energyCalibration.b, energyCalibration.c).toFixed(0);
      }
      return d.toString();
    });
    
    const yAxis = d3.axisLeft(y).ticks(10, ".0s");

    const gx = g.append("g")
      .attr("transform", `translate(0,${height})`)
      .attr("class", "text-gray-400")
      .call(xAxis);

    const gy = g.append("g")
      .attr("class", "text-gray-400")
      .call(yAxis);

    // Grid lines
    g.append("g")
      .attr("class", "grid opacity-10")
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(x).tickSize(-height).tickFormat(() => ""));

    g.append("g")
      .attr("class", "grid opacity-10")
      .call(d3.axisLeft(y).tickSize(-width).tickFormat(() => ""));

    // Line generators
    const line = d3.line<number>()
      .x((_, i) => x(i))
      .y(d => y(Math.max(1, d)));

    // Background data
    if (backgroundData && showBackgroundLocal) {
      g.append("path")
        .datum(backgroundData)
        .attr("class", "bg-path")
        .attr("fill", "none")
        .attr("stroke", "#4b5563") // Gray-600
        .attr("stroke-width", 1)
        .attr("stroke-dasharray", "2,2")
        .attr("opacity", 0.5)
        .attr("d", line);
    }

    // Main data
    const path = g.append("path")
      .datum(data)
      .attr("fill", "none")
      .attr("stroke", "#3b82f6") // Blue-500
      .attr("stroke-width", 1.5)
      .attr("d", line);

    // Peaks
    const peakGroups = g.selectAll(".peak-group")
      .data(peaks)
      .enter()
      .append("g")
      .attr("class", "peak-group")
      .attr("cursor", "pointer")
      .on("click", (event, d) => {
        const index = peaks.indexOf(d);
        if (onPeakSelect) onPeakSelect(index);
      });

    // Uncertainty shaded regions
    peakGroups.append("rect")
      .attr("class", "uncertainty-region")
      .attr("x", d => x(d.channel) - 4)
      .attr("width", 8)
      .attr("y", d => {
        const counts = data[Math.round(d.channel)];
        return y(Math.max(1, counts + d.uncertainty));
      })
      .attr("height", d => {
        const counts = data[Math.round(d.channel)];
        const yTop = y(Math.max(1, counts + d.uncertainty));
        const yBottom = y(Math.max(1, counts - d.uncertainty));
        return Math.max(1, yBottom - yTop);
      })
      .attr("fill", (d, i) => i === selectedPeakIndex ? "#f43f5e" : "#10b981")
      .attr("fill-opacity", 0.15);

    // Vertical peak marker
    peakGroups.append("line")
      .attr("class", "peak-marker")
      .attr("x1", d => x(d.channel))
      .attr("x2", d => x(d.channel))
      .attr("y1", d => y(Math.max(1, data[Math.round(d.channel)])))
      .attr("y2", d => y(Math.max(1, data[Math.round(d.channel)])) - 25)
      .attr("stroke", (d, i) => i === selectedPeakIndex ? "#f43f5e" : "#10b981")
      .attr("stroke-width", (d, i) => i === selectedPeakIndex ? 4 : 2)
      .attr("stroke-linecap", "round");

    // Highlight circle for selected peak
    peakGroups.filter((d, i) => i === selectedPeakIndex)
      .append("circle")
      .attr("cx", d => x(d.channel))
      .attr("cy", d => y(Math.max(1, data[Math.round(d.channel)])) - 25)
      .attr("r", 4)
      .attr("fill", "#f43f5e")
      .attr("class", "selected-peak-indicator");

    // Uncertainty error bars
    peakGroups.append("line")
      .attr("class", "uncertainty-bar")
      .attr("x1", d => x(d.channel))
      .attr("x2", d => x(d.channel))
      .attr("y1", d => {
        const counts = data[Math.round(d.channel)];
        return y(Math.max(1, counts - d.uncertainty));
      })
      .attr("y2", d => {
        const counts = data[Math.round(d.channel)];
        return y(Math.max(1, counts + d.uncertainty));
      })
      .attr("stroke", (d, i) => i === selectedPeakIndex ? "#f43f5e" : "#10b981")
      .attr("stroke-width", 1)
      .attr("opacity", 0.6);

    // Uncertainty caps
    const capWidth = 4;
    peakGroups.append("line")
      .attr("class", "uncertainty-cap-top")
      .attr("x1", d => x(d.channel) - capWidth)
      .attr("x2", d => x(d.channel) + capWidth)
      .attr("y1", d => {
        const counts = data[Math.round(d.channel)];
        return y(Math.max(1, counts + d.uncertainty));
      })
      .attr("y2", d => {
        const counts = data[Math.round(d.channel)];
        return y(Math.max(1, counts + d.uncertainty));
      })
      .attr("stroke", (d, i) => i === selectedPeakIndex ? "#f43f5e" : "#10b981")
      .attr("stroke-width", 1)
      .attr("opacity", 0.6);

    peakGroups.append("line")
      .attr("class", "uncertainty-cap-bottom")
      .attr("x1", d => x(d.channel) - capWidth)
      .attr("x2", d => x(d.channel) + capWidth)
      .attr("y1", d => {
        const counts = data[Math.round(d.channel)];
        return y(Math.max(1, counts - d.uncertainty));
      })
      .attr("y2", d => {
        const counts = data[Math.round(d.channel)];
        return y(Math.max(1, counts - d.uncertainty));
      })
      .attr("stroke", (d, i) => i === selectedPeakIndex ? "#f43f5e" : "#10b981")
      .attr("stroke-width", 1)
      .attr("opacity", 0.6);

    // ROIs
    const roiGroup = g.append("g").attr("class", "rois");
    
    const drawROIs = (xScale: any) => {
      roiGroup.selectAll(".roi-rect").remove();
      roiGroup.selectAll(".roi-label").remove();

      rois.forEach(roi => {
        roiGroup.append("rect")
          .attr("class", "roi-rect")
          .attr("x", xScale(roi.startChannel))
          .attr("width", xScale(roi.endChannel) - xScale(roi.startChannel))
          .attr("y", 0)
          .attr("height", height)
          .attr("fill", "#3b82f6")
          .attr("fill-opacity", 0.1)
          .attr("stroke", "#3b82f6")
          .attr("stroke-width", 1)
          .attr("stroke-dasharray", "4,2");

        roiGroup.append("text")
          .attr("class", "roi-label")
          .attr("x", xScale((roi.startChannel + roi.endChannel) / 2))
          .attr("y", -5)
          .attr("text-anchor", "middle")
          .attr("fill", "#3b82f6")
          .attr("font-size", "10px")
          .attr("font-weight", "bold")
          .text(roi.label || "ROI");
      });
    };

    drawROIs(x);

    // Brush for ROI selection
    const brush = d3.brushX()
      .extent([[0, 0], [width, height]])
      .on("end", (event) => {
        if (!event.selection) return;
        const [x0, x1] = event.selection;
        const startCh = Math.round(x.invert(x0));
        const endCh = Math.round(x.invert(x1));
        
        if (onROIAdd && startCh !== endCh) {
          onROIAdd(Math.min(startCh, endCh), Math.max(startCh, endCh));
        }
        
        // Clear brush selection
        svg.select<SVGGElement>(".brush").call(brush.move as any, null);
      });

    const brushG = g.append("g")
      .attr("class", "brush")
      .call(brush);

    // Zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 100])
      .extent([[0, 0], [width, height]])
      .on("zoom", (event) => {
        const newX = event.transform.rescaleX(x);
        gx.call(xAxis.scale(newX));
        path.attr("d", line.x((_, i) => newX(i)));
        
        peakGroups.selectAll(".peak-marker")
          .attr("x1", d => newX((d as Peak).channel))
          .attr("x2", d => newX((d as Peak).channel));
        
        peakGroups.selectAll(".selected-peak-indicator")
          .attr("cx", d => newX((d as Peak).channel));
        
        peakGroups.selectAll(".uncertainty-region")
          .attr("x", d => newX((d as Peak).channel) - 4);
        
        peakGroups.selectAll(".uncertainty-bar")
          .attr("x1", d => newX((d as Peak).channel))
          .attr("x2", d => newX((d as Peak).channel));
        
        peakGroups.selectAll(".uncertainty-cap-top")
          .attr("x1", d => newX((d as Peak).channel) - capWidth)
          .attr("x2", d => newX((d as Peak).channel) + capWidth);
        
        peakGroups.selectAll(".uncertainty-cap-bottom")
          .attr("x1", d => newX((d as Peak).channel) - capWidth)
          .attr("x2", d => newX((d as Peak).channel) + capWidth);
        
        drawROIs(newX);
        brushG.call(brush.extent([[0, 0], [width, height]]) as any);

        if (backgroundData && showBackgroundLocal) {
          g.select(".bg-path").attr("d", line.x((_, i) => newX(i)));
        }
      });

    svg.call(zoom);

    // Labels
    g.append("text")
      .attr("x", width / 2)
      .attr("y", height + 40)
      .attr("text-anchor", "middle")
      .attr("fill", "#9ca3af")
      .text(energyCalibration ? "Energy (keV)" : "Channel");

    g.append("text")
      .attr("transform", "rotate(-90)")
      .attr("y", -55)
      .attr("x", -height / 2)
      .attr("text-anchor", "middle")
      .attr("fill", "#9ca3af")
      .text("Counts (Log)");

  }, [data, backgroundData, energyCalibration, peaks, selectedPeakIndex, showBackgroundLocal]);

  return (
    <div className={cn("relative w-full h-full bg-[#0f172a] rounded-xl shadow-2xl overflow-hidden border border-slate-800", className)}>
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2 bg-slate-900/80 backdrop-blur-sm border border-slate-700 rounded-lg px-3 py-1.5 shadow-lg">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">BG Line</span>
        <button 
          onClick={() => setShowBackgroundLocal(!showBackgroundLocal)}
          className={cn(
            "relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none",
            showBackgroundLocal ? "bg-blue-600" : "bg-slate-700"
          )}
        >
          <span
            className={cn(
              "inline-block h-3 w-3 transform rounded-full bg-white transition-transform",
              showBackgroundLocal ? "translate-x-5" : "translate-x-1"
            )}
          />
        </button>
      </div>
      <svg ref={svgRef} className="w-full h-full" />
    </div>
  );
});
