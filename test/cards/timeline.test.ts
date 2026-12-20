import { describe, expect, it } from 'vitest';
import { computeFrameLayout, rectsOverlap, themes } from '../../src';
import { layoutTimeline } from '../../src/cards/timeline.layout';

describe('Timeline layout', () => {
  const sampleEvents = [
    { date: '1957', position: 1957, label: 'Sputnik 1', note: 'First artificial satellite.' },
    { date: '1969', position: 1969, label: 'Apollo 11', note: 'First crewed Moon landing.' },
    { date: '1971', position: 1971, label: 'Salyut 1', note: 'First orbital space station.' },
    { date: '1990', position: 1990, label: 'Hubble', note: 'Optical space observatory.' },
    {
      date: '2021',
      position: 2021,
      label: 'James Webb',
      note: 'Infrared L2 telescope.',
      highlight: true,
    },
  ];

  it('spaces dots proportionally to numeric positions while separating colliding cards', () => {
    const layout = layoutTimeline({
      events: sampleEvents,
      width: 1776,
      height: 740,
      scale: 1,
    });
    expect(layout.orientation).toBe('horizontal');
    expect(layout.proportional).toBe(true);

    // Check exact linear proportionality of dot positions along the axis.
    const d0 = layout.events[0].dot.x;
    const d1 = layout.events[1].dot.x;
    const d4 = layout.events[4].dot.x;
    expect((d1 - d0) / (d4 - d0)).toBeCloseTo((1969 - 1957) / (2021 - 1957), 4);

    for (let i = 0; i < layout.events.length; i += 1) {
      expect(layout.events[i].dateFontSize).toBeGreaterThanOrEqual(26);
      expect(layout.events[i].labelFontSize).toBeGreaterThanOrEqual(26);
      for (let j = i + 1; j < layout.events.length; j += 1) {
        expect(rectsOverlap(layout.events[i].cardBox, layout.events[j].cardBox)).toBe(false);
      }
    }
  });

  it('adapts to vertical layout in 9:16 and 1:1 without card or date overlap', () => {
    for (const [w, h] of [
      [1080, 1920],
      [1080, 1080],
    ]) {
      const frame = computeFrameLayout({
        width: w,
        height: h,
        title: 'Deep space milestones',
        theme: themes.ledger,
      });
      const layout = layoutTimeline({
        events: sampleEvents,
        width: frame.plot.width,
        height: frame.plot.height,
        scale: frame.scale,
      });
      expect(layout.orientation).toBe('vertical');
      for (let i = 1; i < layout.events.length; i += 1) {
        expect(rectsOverlap(layout.events[i - 1].cardBox, layout.events[i].cardBox)).toBe(false);
        expect(rectsOverlap(layout.events[i - 1].dateBox, layout.events[i].dateBox)).toBe(false);
      }
    }
  });

  it('handles empty, single-event, and identical-position inputs safely', () => {
    expect(layoutTimeline({ events: [], width: 1200, height: 600 }).events).toHaveLength(0);
    const same = layoutTimeline({
      events: [
        { date: '2020', position: 2020, label: 'Alpha' },
        { date: '2020', position: 2020, label: 'Beta' },
      ],
      width: 1400,
      height: 600,
    });
    expect(same.proportional).toBe(false);
    expect(same.events.every((e) => Number.isFinite(e.dot.x))).toBe(true);
  });
});
