<script lang="ts">
	import { calculatePercentageChange, formatCurrency, isCurrentMonth, isLastMonth } from '$lib';
	import MissingRatesWarning from '$lib/components/custom/currency/missing-rates-warning.svelte';
	import StatCard from '$lib/components/stat-card.svelte';
	import {
		type ConvertedTotal,
		type CurrencyAmount,
		convertedTotal,
		exchangeRatesFor
	} from '$lib/currency';
	import { AccountType } from '$lib/services';
	import type { Expense } from '$lib/services/types';
	import { appState } from '$lib/states.svelte';

	let { expensesInChart }: { expensesInChart: Expense[] } = $props();

	let defaultCurrency = $derived(appState.settings.defaultCurrency);
	let exchangeRates = $derived(appState.settings.exchangeRates);

	let incomesThisMonth = $derived(
		appState.incomes.filter((income) => isCurrentMonth(income.actionedAt ?? income.createdAt))
	);
	let incomesLastMonth = $derived(
		appState.incomes.filter((income) => isLastMonth(income.actionedAt ?? income.createdAt))
	);
	let expensesThisMonth = $derived(
		appState.expenses.filter((expense) => isCurrentMonth(expense.actionedAt ?? expense.createdAt))
	);
	let expensesLastMonth = $derived(
		appState.expenses.filter((expense) => isLastMonth(expense.actionedAt ?? expense.createdAt))
	);
	let savings = $derived(
		appState.accounts
			.filter((account) => account.type !== AccountType.CreditCard)
			.map((account) => ({ currency: account.currency, amount: account.balance }))
	);

	let savingsTotal = $derived(convert(savings));

	let { usedRates, missingCurrencies } = $derived(
		exchangeRatesFor(
			[
				...incomesThisMonth,
				...incomesLastMonth,
				...expensesThisMonth,
				...expensesLastMonth,
				...savings,
				...expensesInChart
			],
			exchangeRates,
			defaultCurrency
		)
	);

	function convert(records: CurrencyAmount[]): ConvertedTotal {
		return convertedTotal(records, exchangeRates, defaultCurrency);
	}

	function subtract(incomes: CurrencyAmount[], expenses: CurrencyAmount[]): CurrencyAmount[] {
		return [...incomes, ...expenses.map(({ currency, amount }) => ({ currency, amount: -amount }))];
	}

	function getTrendDescription(percentChange: number): { icon: 'up' | 'down'; text: string } {
		if (percentChange > 0) {
			return { icon: 'up', text: `Up ${Math.abs(percentChange).toFixed(1)}% this month` };
		} else if (percentChange < 0) {
			return { icon: 'down', text: `Down ${Math.abs(percentChange).toFixed(1)}% this month` };
		}
		return { icon: 'up', text: 'No change this month' };
	}

	function formatBreakdown({ parts }: ConvertedTotal): string | undefined {
		if (parts.every((part) => part.currency === defaultCurrency)) return undefined;
		return parts
			.map(({ currency, amount }, index) => {
				if (index === 0) return formatCurrency(amount, currency);
				return `${amount < 0 ? '-' : '+'} ${formatCurrency(Math.abs(amount), currency)}`;
			})
			.join(' ');
	}

	function formatSetDate(date: Date): string {
		const isThisYear = date.getFullYear() === new Date().getFullYear();
		return date.toLocaleDateString('en-MY', {
			day: 'numeric',
			month: 'short',
			year: isThisYear ? undefined : 'numeric'
		});
	}
</script>

{#snippet trendCard(card: {
	description: string;
	thisMonth: CurrencyAmount[];
	lastMonth: CurrencyAmount[];
})}
	{@const current = convert(card.thisMonth)}
	{@const previous = convert(card.lastMonth)}
	{@const change = calculatePercentageChange(current.total, previous.total)}
	{@const trend = getTrendDescription(change)}
	<StatCard
		description={card.description}
		value={formatCurrency(current.total, defaultCurrency)}
		valueNote={formatBreakdown(current)}
		trendDirection={trend.icon}
		badgeText="{change > 0 ? '+' : ''}{change.toFixed(1)}%"
		footerText={trend.text}
		footerSubText="vs {formatCurrency(previous.total, defaultCurrency)} last month"
	/>
{/snippet}

<MissingRatesWarning currencies={missingCurrencies} />

<div class="flex flex-col gap-3">
	<div
		class="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card"
	>
		{@render trendCard({
			description: 'Income',
			thisMonth: incomesThisMonth,
			lastMonth: incomesLastMonth
		})}
		{@render trendCard({
			description: 'Spending',
			thisMonth: expensesThisMonth,
			lastMonth: expensesLastMonth
		})}
		<StatCard
			description="Savings"
			value={formatCurrency(savingsTotal.total, defaultCurrency)}
			valueNote={formatBreakdown(savingsTotal)}
			trendDirection="up"
			badgeText="Current Total"
			footerText="Accumulated over time"
			footerSubText="Across all accounts"
		/>
		{@render trendCard({
			description: 'Left to Spend',
			thisMonth: subtract(incomesThisMonth, expensesThisMonth),
			lastMonth: subtract(incomesLastMonth, expensesLastMonth)
		})}
	</div>

	{#if usedRates.length > 0}
		<p class="px-4 text-sm text-muted-foreground lg:px-6">
			Converted at
			{usedRates
				.map(
					({ from, to, rateText, setAt }) =>
						`1 ${from} = ${rateText} ${to}, set ${formatSetDate(setAt)}`
				)
				.join(' · ')}
		</p>
	{/if}
</div>
