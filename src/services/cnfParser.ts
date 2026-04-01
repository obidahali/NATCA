import { SpectrumData } from '../types';

/**
 * Mock CNF parser. In a real application, this would use a library or 
 * custom binary parsing logic for Canberra CNF files.
 */
export async function parseCNF(file: File): Promise<SpectrumData> {
  // Simulate parsing delay
  await new Promise(resolve => setTimeout(resolve, 1000));

  // For demonstration, we'll generate a mock spectrum if it's a "fake" CNF
  // or try to read it as text if it's a CSV/JSON for testing.
  
  const text = await file.text();
  try {
    // Try parsing as JSON first (for our own export/import)
    const data = JSON.parse(text);
    if (data.channels) return data;
  } catch (e) {
    // Fallback to mock data generation
  }

  // Generate mock data for demonstration
  const channels = new Array(4096).fill(0).map((_, i) => {
    // Background
    let counts = Math.floor(Math.random() * 10) + 5;
    // Mock peaks
    const peaks = [
      { pos: 661.6, amp: 5000, sigma: 2 }, // Cs-137
      { pos: 1173.2, amp: 3000, sigma: 2.5 }, // Co-60
      { pos: 1332.5, amp: 2800, sigma: 2.5 }, // Co-60
      { pos: 1460.8, amp: 1000, sigma: 3 }, // K-40
    ];
    
    // Calibration: E = 0.5 * ch
    const energy = i * 0.5;
    
    peaks.forEach(p => {
      counts += p.amp * Math.exp(-Math.pow(energy - p.pos, 2) / (2 * Math.pow(p.sigma, 2)));
    });
    
    return Math.floor(counts);
  });

  return {
    name: file.name,
    date: new Date().toISOString(),
    detector: "HPGe Detector 01",
    liveTime: 3600,
    realTime: 3650,
    channels: channels,
    energyCalibration: { a: 0, b: 0.5, c: 0 },
    fwhmCalibration: { a: 1.5, b: 0.002 },
    efficiencyCalibration: [
      { energy: 100, efficiency: 0.05 },
      { energy: 500, efficiency: 0.02 },
      { energy: 1000, efficiency: 0.01 },
      { energy: 2000, efficiency: 0.005 },
    ]
  };
}
