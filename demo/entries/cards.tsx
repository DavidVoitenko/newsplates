import type { DemoEntry } from '../types';
import { BigNumber } from '../../src/cards/BigNumber';
import { KeyPoints } from '../../src/cards/KeyPoints';
import { Quote } from '../../src/cards/Quote';
import { Timeline } from '../../src/cards/Timeline';
import { Versus } from '../../src/cards/Versus';

export const entries: DemoEntry[] = [
  {
    name: 'BigNumber',
    render: (theme) => (
      <BigNumber
        theme={theme}
        title="Global surface warming in 2024"
        subtitle="Annual mean temperature anomaly relative to 1951–1980 baseline"
        source="Source: NASA GISS Surface Temperature Analysis (GISTEMP v4)"
        value={1.28}
        from={0}
        decimals={2}
        signed
        suffix="°C"
        label="Warmest calendar year in the instrumental record"
        context="Up from +0.26°C in 1980 across global land and ocean stations."
        delta={{ value: '+0.11°C', label: 'vs 2023', direction: 'up' }}
        sparkline={[0.26, 0.45, 0.39, 0.73, 0.9, 1.01, 1.17, 1.28]}
        sparklineLabels={['1980', '2024']}
      />
    ),
  },
  {
    name: 'Quote',
    render: (theme) => (
      <Quote
        theme={theme}
        title="On engineering discipline"
        source="Source: Presidential Commission on the Space Shuttle Challenger Accident, Appendix F"
        quote="For a successful technology, reality must take precedence over public relations, for Nature cannot be fooled."
        highlight={['reality must take precedence', 'Nature cannot be fooled']}
        author="Richard P. Feynman"
        role="Personal Observations on the Reliability of the Shuttle"
        date="June 1986"
      />
    ),
  },
  {
    name: 'Timeline',
    render: (theme) => (
      <Timeline
        theme={theme}
        title="Six decades of deep space exploration"
        subtitle="Selected robotic and crewed milestones beyond Earth orbit"
        source="Source: NASA Space Science Data Coordinated Archive"
        events={[
          {
            date: '1957',
            position: 1957,
            label: 'Sputnik 1',
            note: 'First artificial satellite placed into Earth orbit.',
          },
          {
            date: '1969',
            position: 1969,
            label: 'Apollo 11',
            note: 'First crewed landing on the lunar surface.',
          },
          {
            date: '1977',
            position: 1977,
            label: 'Voyager 1 & 2',
            note: 'Grand Tour probes launched toward the outer planets.',
          },
          {
            date: '1990',
            position: 1990,
            label: 'Hubble telescope',
            note: 'Optical observatory deployed in low Earth orbit.',
          },
          {
            date: '2012',
            position: 2012,
            label: 'Curiosity on Mars',
            note: 'Nuclear-powered rover lands in Gale Crater.',
          },
          {
            date: '2021',
            position: 2021,
            label: 'James Webb',
            note: 'Infrared observatory launched to Sun–Earth L2.',
            highlight: true,
          },
        ]}
      />
    ),
  },
  {
    name: 'Versus',
    render: (theme) => (
      <Versus
        theme={theme}
        title="Earth and Mars by the numbers"
        subtitle="Equatorial physical and orbital properties"
        source="Source: NASA Planetary Fact Sheet"
        left={{ name: 'Earth', subtitle: 'Third planet · 1.00 AU' }}
        right={{ name: 'Mars', subtitle: 'Fourth planet · 1.52 AU' }}
        rows={[
          { label: 'Diameter', left: 12756, right: 6792, suffix: ' km', decimals: 0 },
          { label: 'Surface gravity', left: 9.8, right: 3.7, suffix: ' m/s²', decimals: 1 },
          { label: 'Escape velocity', left: 11.2, right: 5.0, suffix: ' km/s', decimals: 1 },
          {
            label: 'Orbital period',
            left: 365.2,
            right: 687.0,
            suffix: ' days',
            decimals: 1,
            winner: 'none',
          },
          { label: 'Natural moons', left: 1, right: 2, decimals: 0 },
        ]}
      />
    ),
  },
  {
    name: 'KeyPoints',
    render: (theme) => (
      <KeyPoints
        theme={theme}
        title="Four fundamental interactions"
        subtitle="Forces governing matter and energy in modern physics"
        source="Source: Particle Data Group (Review of Particle Physics)"
        points={[
          {
            label: 'Strong nuclear force',
            note: 'Binds quarks inside protons and neutrons via gluons at femtometer scale.',
            metric: '10⁻¹⁵ m',
            highlight: true,
          },
          {
            label: 'Electromagnetism',
            note: 'Acts between charged particles through photons; governs chemistry and light.',
            metric: 'Infinite',
          },
          {
            label: 'Weak nuclear force',
            note: 'Mediates radioactive beta decay and solar fusion via W and Z bosons.',
            metric: '10⁻¹⁸ m',
          },
          {
            label: 'Gravitation',
            note: 'Shapes planetary orbits, stars, and cosmic structure via spacetime curvature.',
            metric: 'Infinite',
          },
        ]}
      />
    ),
  },
];
