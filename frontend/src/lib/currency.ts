import type { Setting } from '$lib/services/types';

export type ExchangeRate = {
	from: string;
	to: string;
	rate: number;
	rateText: string;
	setAt: Date;
};

export type CurrencyAmount = { currency: string; amount: number };

export type ConvertedTotal = { total: number; parts: CurrencyAmount[] };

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

export function defaultAndRecentCurrencies(
	records: { currency: string; actionedAt: string; createdAt: string }[],
	defaultCurrency: string,
	now: Date
): string[] {
	const oneYearAgo = new Date(now);
	oneYearAgo.setFullYear(now.getFullYear() - 1);
	oneYearAgo.setHours(0, 0, 0, 0);
	const recent = records.filter((r) => new Date(r.actionedAt ?? r.createdAt) >= oneYearAgo);
	return [defaultCurrency, ...foreignCurrenciesIn(recent, defaultCurrency)];
}

export function totalInCurrency(records: CurrencyAmount[], currency: string): number {
	return records.filter((r) => r.currency === currency).reduce((total, r) => total + r.amount, 0);
}

export function convertedTotal(
	records: CurrencyAmount[],
	rates: ExchangeRate[],
	defaultCurrency: string
): ConvertedTotal {
	const parts: CurrencyAmount[] = [];
	let total = 0;
	for (const currency of [defaultCurrency, ...foreignCurrenciesIn(records, defaultCurrency)]) {
		const rate = rateToDefault(currency, rates, defaultCurrency);
		const amount = roundToCents(totalInCurrency(records, currency));
		if (rate === undefined || amount === 0) continue;
		parts.push({ currency, amount });
		total += amount * rate;
	}
	return { total: roundToCents(total), parts };
}

export function convertRecords<T extends CurrencyAmount>(
	records: T[],
	rates: ExchangeRate[],
	defaultCurrency: string
): T[] {
	return records.flatMap((record) => {
		const rate = rateToDefault(record.currency, rates, defaultCurrency);
		if (rate === undefined) return [];
		return [{ ...record, currency: defaultCurrency, amount: record.amount * rate }];
	});
}

export function convertTotalTo(
	records: CurrencyAmount[],
	currency: string,
	rates: ExchangeRate[],
	defaultCurrency: string
): { total: number; missingCurrencies: string[] } {
	const ownTotal = totalInCurrency(records, currency);
	const foreign = records.filter((r) => r.currency !== currency && r.amount !== 0);
	const { missingCurrencies } = exchangeRatesFor(foreign, rates, defaultCurrency);
	const rate = rateToDefault(currency, rates, defaultCurrency);
	if (foreign.length > 0 && rate === undefined) {
		return {
			total: roundToCents(ownTotal),
			missingCurrencies: [...missingCurrencies, currency].sort()
		};
	}
	const foreignTotal = totalInCurrency(
		convertRecords(foreign, rates, defaultCurrency),
		defaultCurrency
	);
	return { total: roundToCents(ownTotal + foreignTotal / (rate ?? 1)), missingCurrencies };
}

export function netByCurrency(
	incomes: CurrencyAmount[],
	expenses: CurrencyAmount[],
	currencies: string[]
): { currency: string; income: number; expense: number; net: number }[] {
	return currencies.map((currency) => {
		const income = roundToCents(totalInCurrency(incomes, currency));
		const expense = roundToCents(totalInCurrency(expenses, currency));
		return { currency, income, expense, net: roundToCents(income - expense) };
	});
}

export function exchangeRatesFor(
	records: CurrencyAmount[],
	rates: ExchangeRate[],
	defaultCurrency: string
): { usedRates: ExchangeRate[]; missingCurrencies: string[] } {
	const nonZero = records.filter((r) => r.amount !== 0);
	const usedRates: ExchangeRate[] = [];
	const missingCurrencies: string[] = [];
	for (const currency of foreignCurrenciesIn(nonZero, defaultCurrency)) {
		const rate = findExchangeRate(rates, currency, defaultCurrency);
		if (rate) usedRates.push(rate);
		else missingCurrencies.push(currency);
	}
	return { usedRates, missingCurrencies };
}

function rateToDefault(
	currency: string,
	rates: ExchangeRate[],
	defaultCurrency: string
): number | undefined {
	if (currency === defaultCurrency) return 1;
	return findExchangeRate(rates, currency, defaultCurrency)?.rate;
}

function roundToCents(amount: number): number {
	const cents = Math.round(amount * 100);
	return cents === 0 ? 0 : cents / 100;
}

// Database timestamps are UTC but arrive without a zone.
function parseDatabaseTimestamp(timestamp: string): Date {
	return new Date(`${timestamp}Z`);
}
