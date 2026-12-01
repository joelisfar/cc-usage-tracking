import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { newMonth } from '../calc.ts';

// The store reads USAGE_DATA_DIR once at import, so point it at a temp folder first.
const dir = mkdtempSync(path.join(tmpdir(), 'usage-store-'));
process.env.USAGE_DATA_DIR = dir;
const { ensureMonth, listMonths, readMonth } = await import('./store.ts');

const seed = (month: string, allotment: number, target?: number) =>
	writeFileSync(
		path.join(dir, `${month}.json`),
		JSON.stringify(newMonth(month, allotment, ['2026-11-26'], target))
	);

beforeEach(() => {
	for (const f of readdirSync(dir)) rmSync(path.join(dir, f));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('ensureMonth', () => {
	it('creates a missing month from the latest earlier one with no days off', async () => {
		seed('2026-10', 480, 70);
		seed('2026-11', 510, 90);
		const { created, data } = await ensureMonth('2026-12');
		expect(created).toBe(true);
		expect(data).toMatchObject({ month: '2026-12', allotment: 510, target: 90 });
		// Only weekends are off: December 2026 has 23 weekdays and none were marked off.
		expect(data.days.filter((d) => d.workday)).toHaveLength(23);
		expect(await listMonths()).toEqual(['2026-10', '2026-11', '2026-12']);
	});

	it('does nothing when the month already exists', async () => {
		seed('2026-11', 510);
		const first = await ensureMonth('2026-11');
		expect(first.created).toBe(false);
		expect(await listMonths()).toEqual(['2026-11']);
	});

	it('copies from an earlier month, not a later one, and omits a missing target', async () => {
		seed('2026-09', 400);
		seed('2027-02', 900, 50);
		const { data } = await ensureMonth('2026-10');
		expect(data.allotment).toBe(400);
		expect(data.target).toBeUndefined();
	});

	it('errors when there is no earlier month to copy from', async () => {
		seed('2027-02', 900);
		await expect(ensureMonth('2026-10')).rejects.toThrow(/No earlier month/);
		await expect(ensureMonth('2026-13')).rejects.toThrow(/Bad month/);
	});
});
