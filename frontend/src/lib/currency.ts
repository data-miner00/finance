import type { Setting } from '$lib/services/types';

export type ExchangeRate = {
	from: string;
	to: string;
	rate: number;
	rateText: string;
	setAt: Date;
};

const EXCHANGE_RATE_PREFIX = 'exchangeRate';

export function exchangeRateKey(from: string, to: string): string {
	return `${EXCHANGE_RATE_PREFIX}:${from}:${to}`;
}

function parseRate(text: string): number | null {
	if (!/^(\d+(\.\d+)?|\.\d+)$/.test(text.trim())) return null;
	const rate = Number(text);
	return rate > 0 && Number.isFinite(rate) ? rate : null;
}

export function isInvalidRate(text: string): boolean {
	return text.trim() !== '' && parseRate(text) === null;
}

export function parseExchangeRates(settings: Setting[]): ExchangeRate[] {
	return settings.flatMap(({ key, value, updatedAt }) => {
		const [prefix, from, to] = key.split(':');
		const rate = parseRate(value);
		if (prefix !== EXCHANGE_RATE_PREFIX || !from || !to || rate === null) return [];
		return [{ from, to, rate, rateText: value, setAt: parseDatabaseTimestamp(updatedAt) }];
	});
}

export function changedExchangeRateValues(
	drafts: Record<string, string>,
	saved: ExchangeRate[]
): Record<string, string> {
	const savedRates = new Map(saved.map((r) => [exchangeRateKey(r.from, r.to), r.rate]));
	const values: Record<string, string> = {};
	for (const [key, text] of Object.entries(drafts)) {
		const isChanged = parseRate(text) !== (savedRates.get(key) ?? null);
		if (isChanged && !isInvalidRate(text)) values[key] = text.trim();
	}
	return values;
}

export function findExchangeRate(
	rates: ExchangeRate[],
	from: string,
	to: string
): ExchangeRate | undefined {
	return rates.find((r) => r.from === from && r.to === to);
}

export function foreignCurrenciesIn(
	records: { currency: string }[],
	defaultCurrency: string
): string[] {
	const currencies = new Set(records.map((r) => r.currency));
	currencies.delete(defaultCurrency);
	return [...currencies].sort();
}

// Database timestamps are UTC but arrive without a zone.
function parseDatabaseTimestamp(timestamp: string): Date {
	return new Date(`${timestamp}Z`);
}
