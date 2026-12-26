<script lang="ts">
	import { type RowSelectionState } from '@tanstack/table-core';
	import { onMount } from 'svelte';

	import { isCurrentMonth, isLastMonth } from '$lib';
	import CurrencyPanels from '$lib/components/custom/currency/currency-panels.svelte';
	import CurrencySwitcher from '$lib/components/custom/currency/currency-switcher.svelte';
	import MissingRatesWarning from '$lib/components/custom/currency/missing-rates-warning.svelte';
	import MoneyTrendCard from '$lib/components/custom/currency/money-trend-card.svelte';
	import DataTable from '$lib/components/data-table-revamp.svelte';
	import StatCard from '$lib/components/stat-card.svelte';
	import * as Tabs from '$lib/components/ui/tabs/index.js';
	import { convertRecords, exchangeRatesFor, netByCurrency, totalInCurrency } from '$lib/currency';
	import { appState, currenciesInUse } from '$lib/states.svelte';

	import CumulativeIncome from './charts/cumulative-income.svelte';
	import MonthlyDistribution from './charts/monthly-distribution.svelte';
	import MonthlyNetIncome from './charts/monthly-net-income.svelte';
	import SavingsRate from './charts/savings-rate.svelte';
	import BulkActionsToolbar from './data-table/bulk-actions-toolbar.svelte';
	import { columns } from './data-table/column';

	onMount(() => {
		appState.pageTitle = 'Incomes';
		appState.currentPage = 'income';
	});

	function getTrendDescriptionPercentagePoints(
		pointChange: number,
		period: string
	): { direction: 'up' | 'down'; text: string } {
		if (pointChange > 0) {
			return { direction: 'up', text: `Up ${Math.abs(pointChange).toFixed(1)}pp ${period}` };
		} else if (pointChange < 0) {
			return { direction: 'down', text: `Down ${Math.abs(pointChange).toFixed(1)}pp ${period}` };
		}
		return { direction: 'up', text: `No change ${period}` };
	}

	type MonthlyBucket = { month: string; monthKey: string; total: number };

	function groupByMonth(items: { actionedAt: string; amount: number }[]): MonthlyBucket[] {
		const monthMap = new Map<string, number>();

		for (const item of items) {
			const date = new Date(item.actionedAt);
			const monthKey = `${date.getFullYear()}-${String(date.getMonth()).padStart(2, '0')}`;

			monthMap.set(monthKey, (monthMap.get(monthKey) ?? 0) + item.amount);
		}

		return Array.from(monthMap.entries())
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([monthKey, total]) => {
				const [year, monthIndex] = monthKey.split('-').map(Number);
				const month = new Date(year, monthIndex, 1).toLocaleString('default', {
					month: 'long',
					year: 'numeric'
				});
				return { month, monthKey, total: Math.round(total * 100) / 100 };
			});
	}

	const now = new Date();
	const currentMonthKey = monthKeyOf(now);
	const lastMonthKey = monthKeyOf(new Date(now.getFullYear(), now.getMonth() - 1, 1));

	let defaultCurrency = $derived(appState.settings.defaultCurrency);
	let exchangeRates = $derived(appState.settings.exchangeRates);
	let currencies = $derived(currenciesInUse(now));

	let pickedCurrency = $state('');
	let chartCurrency = $derived(
		currencies.includes(pickedCurrency) ? pickedCurrency : currencies[0]
	);
	let monthlyIncome = $derived(
		groupByMonth(appState.incomes.filter((income) => income.currency === chartCurrency))
	);
	let monthlyExpenses = $derived(
		groupByMonth(appState.expenses.filter((expense) => expense.currency === chartCurrency))
	);

	let convertedMonthlyIncome = $derived(
		groupByMonth(convertRecords(appState.incomes, exchangeRates, defaultCurrency))
	);
	let convertedMonthlyExpenses = $derived(
		groupByMonth(convertRecords(appState.expenses, exchangeRates, defaultCurrency))
	);

	// TODO: Last 6 month
	let monthlyNetIncome = $derived.by(() => {
		const monthKeys = new Set([
			...monthlyIncome.map((m) => m.monthKey),
			...monthlyExpenses.map((m) => m.monthKey)
		]);

		return Array.from(monthKeys)
			.sort()
			.map((monthKey) => {
				const income = monthlyIncome.find((m) => m.monthKey === monthKey);
				const expense = monthlyExpenses.find((m) => m.monthKey === monthKey);
				const month = (income ?? expense)!.month;
				const netIncome = (income?.total ?? 0) - (expense?.total ?? 0);
				return { month, netIncome };
			});
	});

	// TODO: Last 6 month
	let monthlySavingsRate = $derived.by(() =>
		convertedMonthlyIncome
			.filter((income) => income.total > 0)
			.map((income) => {
				const expense = convertedMonthlyExpenses.find((e) => e.monthKey === income.monthKey);
				const savingsRate = ((income.total - (expense?.total ?? 0)) / income.total) * 100;
				return { month: income.month, savingsRate: Math.max(0, Math.round(savingsRate * 10) / 10) };
			})
	);

	function monthKeyOf(date: Date): string {
		return `${date.getFullYear()}-${String(date.getMonth()).padStart(2, '0')}`;
	}

	function getMonthTotal(buckets: MonthlyBucket[], monthKey: string): number {
		return buckets.find((bucket) => bucket.monthKey === monthKey)?.total ?? 0;
	}

	function getMonthlyAverageForYear(currency: string, year: number): number {
		const inYear = appState.incomes.filter(
			(income) => new Date(income.actionedAt).getFullYear() === year
		);
		return Math.round((totalInCurrency(inYear, currency) / 12) * 100) / 100;
	}

	function getMonthTotalsInCurrency(currency: string, isInMonth: (date: string) => boolean) {
		const [totals] = netByCurrency(
			appState.incomes.filter((income) => isInMonth(income.actionedAt)),
			appState.expenses.filter((expense) => isInMonth(expense.actionedAt)),
			[currency]
		);
		return totals;
	}

	function getSavingsRate(monthKey: string): number {
		const income = getMonthTotal(convertedMonthlyIncome, monthKey);
		if (income <= 0) return 0;
		const expense = getMonthTotal(convertedMonthlyExpenses, monthKey);
		return Math.round(((income - expense) / income) * 1000) / 10;
	}

	let savingsRateThisMonth = $derived(getSavingsRate(currentMonthKey));
	let savingsRateLastMonth = $derived(getSavingsRate(lastMonthKey));

	let incomeMonthKeys = $derived(
		new Set(appState.incomes.map((income) => monthKeyOf(new Date(income.actionedAt))))
	);
	let savingsRateRecords = $derived([
		...appState.incomes,
		...appState.expenses.filter((expense) =>
			incomeMonthKeys.has(monthKeyOf(new Date(expense.actionedAt)))
		)
	]);
	let { usedRates, missingCurrencies } = $derived(
		exchangeRatesFor(savingsRateRecords, exchangeRates, defaultCurrency)
	);
	let usesManyCurrencies = $derived(currencies.length > 1);

	// Cumulative income for the current year (YTD running total)
	let cumulativeIncome = $derived.by(() => {
		const currentYearPrefix = `${now.getFullYear()}-`;
		let running = 0;
		return monthlyIncome
			.filter((bucket) => bucket.monthKey.startsWith(currentYearPrefix))
			.map((bucket) => {
				running += bucket.total;
				return { month: bucket.month, cumulative: Math.round(running * 100) / 100 };
			});
	});

	let rowSelection = $state<RowSelectionState>({});
	let selectedIncomeIds = $derived(
		Object.entries(rowSelection)
			.filter(([, selected]) => selected)
			.map(([id]) => id)
	);
</script>

<div class="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
	<div class="px-4 lg:px-6">
		<div class="max-w-4xl space-y-2">
			<h1 class="text-xl font-bold">Incomes</h1>
			<p class="text-sm text-muted-foreground">
				Track your income with a sortable income table, category filters, and summary totals.
			</p>
		</div>
	</div>

	<MissingRatesWarning currencies={missingCurrencies} />

	<CurrencyPanels {currencies}>
		{#snippet moneyCards(currency)}
			{@const thisMonth = getMonthTotalsInCurrency(currency, isCurrentMonth)}
			{@const lastMonth = getMonthTotalsInCurrency(currency, isLastMonth)}
			<MoneyTrendCard
				description="Average monthly income"
				current={getMonthlyAverageForYear(currency, now.getFullYear())}
				previous={getMonthlyAverageForYear(currency, now.getFullYear() - 1)}
				{currency}
				trendSuffix="this year"
				comparedTo="last year"
			/>
			<MoneyTrendCard
				description="Total income this month"
				current={thisMonth.income}
				previous={lastMonth.income}
				{currency}
				trendSuffix="this month"
				comparedTo="last month"
			/>
			<MoneyTrendCard
				description="Net income this month"
				current={thisMonth.net}
				previous={lastMonth.net}
				{currency}
				trendSuffix="this month"
				comparedTo="last month"
			/>
		{/snippet}

		{#snippet sharedCards()}
			<StatCard
				description="Savings rate this month"
				value="{savingsRateThisMonth.toFixed(1)}%"
				valueNote={usesManyCurrencies ? `Converted to ${defaultCurrency}` : undefined}
				trendDirection={getTrendDescriptionPercentagePoints(
					savingsRateThisMonth - savingsRateLastMonth,
					'this month'
				).direction}
				badgeText="{savingsRateThisMonth - savingsRateLastMonth > 0 ? '+' : ''}{(
					savingsRateThisMonth - savingsRateLastMonth
				).toFixed(1)}pp"
				footerText={getTrendDescriptionPercentagePoints(
					savingsRateThisMonth - savingsRateLastMonth,
					'this month'
				).text}
				footerSubText="vs {savingsRateLastMonth.toFixed(1)}% last month"
			/>
		{/snippet}
	</CurrencyPanels>

	<Tabs.Root value="records" class="gap-4">
		<div class="px-4 lg:px-6">
			<Tabs.List>
				<Tabs.Trigger value="records">Records</Tabs.Trigger>
				<Tabs.Trigger value="visualizations">Visualizations</Tabs.Trigger>
			</Tabs.List>
		</div>

		<Tabs.Content value="records" class="flex flex-col gap-4">
			<div class="px-4 lg:px-6">
				<BulkActionsToolbar selectedIds={selectedIncomeIds} onCleared={() => (rowSelection = {})} />
				<DataTable
					data={appState.incomes}
					{columns}
					enableRowSelection
					getRowId={(income) => income.id}
					bind:rowSelection
				/>
			</div>
		</Tabs.Content>

		<Tabs.Content value="visualizations" class="flex flex-col gap-4">
			<CurrencySwitcher
				{currencies}
				bind:value={() => chartCurrency, (currency) => (pickedCurrency = currency)}
			/>
			<div class="grid grid-cols-1 gap-4 px-4 lg:grid-cols-2 lg:px-6">
				<MonthlyDistribution chartData={monthlyIncome} currency={chartCurrency} />
				<MonthlyNetIncome chartData={monthlyNetIncome} currency={chartCurrency} />
				<SavingsRate
					chartData={monthlySavingsRate}
					convertedTo={usesManyCurrencies || usedRates.length > 0 ? defaultCurrency : undefined}
				/>
				<CumulativeIncome chartData={cumulativeIncome} currency={chartCurrency} />
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>
