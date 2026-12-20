import { describe, expect, it } from 'vitest';
import * as newsplates from '../src';

describe('README', () => {
  it('exports every component it lists', async () => {
    const { readFileSync } = await import('node:fs');
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const names = [...readme.matchAll(/^- `(\w+)`:/gm)].map((match) => match[1]);
    expect(names).toHaveLength(35);
    expect(names.filter((name) => !(name in newsplates))).toEqual([]);
  });
});
