import {expect, test} from 'bun:test';
import {isBuyDay} from './is-buy-day.ts';

test('buys on weekends and Norwegian public holidays', () => {
	for (const date of [
		'2026-01-03', // Saturday
		'2026-01-04', // Sunday
		'2026-04-06', // Easter Monday
		'2027-05-17', // Constitution Day
		'2026-12-26', // Public holiday on a Saturday
	]) {
		expect(isBuyDay(new Date(date))).toBe(true);
	}
});

test('skips ordinary weekdays, observances and bank-only holidays', () => {
	for (const date of ['2026-01-05', '2026-05-08', '2026-12-24']) {
		expect(isBuyDay(new Date(date))).toBe(false);
	}
});

test('uses Oslo midnight for holidays and weekends', () => {
	expect(isBuyDay(new Date('2026-12-31T22:59Z'))).toBe(false);
	expect(isBuyDay(new Date('2026-12-31T23:00Z'))).toBe(true);
	expect(isBuyDay(new Date('2026-07-03T21:59Z'))).toBe(false);
	expect(isBuyDay(new Date('2026-07-03T22:00Z'))).toBe(true);
});
