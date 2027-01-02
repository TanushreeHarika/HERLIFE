import { describe, expect, it } from 'vitest';
import { classifyTrafficRatio, fetchTomTomTraffic, formatTravelTime } from './tomtomTraffic';

describe('TomTom traffic intelligence', () => {
  it('classifies 0–40% as significantly slower than normal', () => {
    const result = classifyTrafficRatio(15, 50, false);
    expect(result.trafficRatio).toBe(30);
    expect(result.band).toBe('slow');
    expect(result.classification).toBe('Significantly slower than normal');
  });

  it('classifies 40–70% as moderate congestion', () => {
    const result = classifyTrafficRatio(25, 50, false);
    expect(result.trafficRatio).toBe(50);
    expect(result.band).toBe('moderate');
    expect(result.classification).toBe('Moderate congestion');
  });

  it('classifies 70–100% as relatively free-flowing traffic', () => {
    const result = classifyTrafficRatio(45, 50, false);
    expect(result.trafficRatio).toBe(90);
    expect(result.band).toBe('free_flowing');
    expect(result.classification).toBe('Relatively free-flowing traffic');
  });

  it('handles zero freeFlowSpeed and missing values safely', () => {
    expect(classifyTrafficRatio(20, 0, false).trafficRatio).toBeNull();
    expect(classifyTrafficRatio(null, 50, false).band).toBe('unavailable');
    expect(classifyTrafficRatio(0, 50, false).trafficRatio).toBe(0);
    expect(classifyTrafficRatio(0, 50, false).band).toBe('slow');
  });

  it('reports road closure distinctly', () => {
    const result = classifyTrafficRatio(0, 50, true);
    expect(result.band).toBe('closed');
    expect(result.classification).toBe('Road closure reported');
  });

  it('formats travel time cleanly', () => {
    expect(formatTravelTime(42)).toBe('42s');
    expect(formatTravelTime(125)).toBe('2m 5s');
    expect(formatTravelTime(null)).toBe('—');
  });

  it('rejects invalid coordinates on the client before making a network request', async () => {
    await expect(fetchTomTomTraffic(999, 78.72)).rejects.toThrow('Invalid coordinates');
    await expect(fetchTomTomTraffic(17.34, -200)).rejects.toThrow('Invalid coordinates');
  });
});
