<script lang="ts">
	import { type DateValue, getLocalTimeZone, today } from '@internationalized/date';
	import { ArrowBigLeft, ArrowBigRight, ChevronDownIcon, RefreshCcw, X } from '@lucide/svelte';
	import { type RowSelectionState } from '@tanstack/table-core';
	import { type DateRange } from 'bits-ui';
	import { formatDateRange } from 'little-date';
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';

	import {
		calculatePercentageChange,
		formatCurrency,
		isCurrentMonth,
		isLastMonth,
		isToday,
		isYesterday
	} from '$lib';
	import CurrencyPanels from '$lib/components/custom/currency/currency-panels.svelte';
	import CurrencySwitcher from '$lib/components/custom/currency/currency-switcher.svelte';
	import MultiSelectFilter from '$lib/components/custom/table-common/multi-select-filter.svelte';
	import NumberRangeFilter from '$lib/components/custom/table-common/number-range-filter.svelte';
	import DataTable from '$lib/components/data-table-revamp.svelte';
	import StatCard from '$lib/components/stat-card.svelte';
	import { Button } from '$lib/components/ui/button';
	import * as ButtonGroup from '$lib/components/ui/button-group/index.js';
	import * as Popover from '$lib/components/ui/popover/index.js';
	import { RangeCalendar } from '$lib/components/ui/range-calendar/index.js';
	import * as Tabs from '$lib/components/ui/tabs/index.js';
	import { defaultAndRecentCurrencies, totalInCurrency } from '$lib/currency';
	import type { Expense } from '$lib/services/types';
	import { appState } from '$lib/states.svelte';
	import type { DailyTotal, MonthlyTotal } from '$lib/types';

	import CategoryCost from './charts/category-cost.svelte';
	import CategoryCount from './charts/category-count.svelte';
	import DailySpending from './charts/daily-spending.svelte';
	import TotalByMonth from './charts/total-month.svelte';
	import BulkActionsToolbar from './data-table/bulk-actions-toolbar.svelte';
	import { columns } from './data-table/column';

	const id = $props.id();

	function getTrendDescription(
		percentChange: number,
		period: string
	): { direction: 'up' | 'down'; text: string } {
		if (percentChange > 0) {
			return { direction: 'up', text: `Up ${Math.abs(percentChange).toFixed(1)}% ${period}` };
		} else if (percentChange < 0) {
			return { direction: 'down', text: `Down ${Math.abs(percentChange).toFixed(1)}% ${period}` };
		}
		return { direction: 'up', text: `No change ${period}` };
	}

	onMount(() => {
		appState.pageTitle = 'Expenses';
		appState.currentPage = 'expense';
	});

	function groupExpensesByMonth(expenses: Expense[]): MonthlyTotal[] {
		const monthMap = new Map<string, number>();

		for (const expense of expenses) {
			const date = new Date(expense.actionedAt || expense.createdAt);
			const month = date.toLocaleString('default', { month: 'long' }); // e.g. "January"

			monthMap.set(month, (monthMap.get(month) ?? 0) + expense.amount);
		}

		return Array.from(monthMap.entries())
			.reverse()
			.map(([month, total]) => ({
				month,
				total: Math.round(total * 100) / 100 // avoid floating point drift
			}));
	}

	function groupExpensesByDay(expenses: Expense[]): DailyTotal[] {
		const dayMap = new Map<Date, number>();

		const today = new Date();
		const dateInt = today.getDate();

		const mappedExpenses = expenses.map((expense) => ({
			effectiveDate: new Date(expense.actionedAt ?? expense.createdAt),
			total: expense.amount
		}));

		// last 7 days
		for (let i = dateInt; i > dateInt - 7; --i) {
			today.setDate(today.getDate() - 1);
			const currentMonth = today.getMonth();
			const currentDate = today.getDate();
			const totalAmount = mappedExpenses
				.filter((expense) => {
					return (
						expense.effectiveDate.getDate() == currentDate &&
						expense.effectiveDate.getMonth() == currentMonth
					);
				})
				.reduce((prev, curr) => prev + curr.total, 0);

			dayMap.set(new Date(today.getFullYear(), currentMonth, currentDate), totalAmount);
		}

		return Array.from(dayMap.entries())
			.reverse()
			.map(
				([day, total]): DailyTotal => ({
					day,
					total: Math.round(total * 100) / 100
				})
			);
	}

	const now = new Date();
	const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
	let currencies = $derived(
		defaultAndRecentCurrencies(
			[...appState.expenses, ...appState.incomes],
			appState.settings.defaultCurrency,
			now
		)
	);

	let pickedCurrency = $state('');
	let chartCurrency = $derived(
		currencies.includes(pickedCurrency) ? pickedCurrency : currencies[0]
	);
	let chartExpenses = $derived(
		appState.expenses.filter((expense) => expense.currency === chartCurrency)
	);
	let monthlyExpense = $derived(groupExpensesByMonth(chartExpenses));
	let dailySpending = $derived(groupExpensesByDay(chartExpenses));

	function getTotalSpent(currency: string, isInPeriod: (date: string) => boolean): number {
		return totalInCurrency(
			appState.expenses.filter((expense) => isInPeriod(expense.actionedAt ?? expense.createdAt)),
			currency
		);
	}

	function getAverageForMonth(currency: string, year: number, month: number): number {
		const filtered = appState.expenses.filter((expense) => {
			const date = new Date(expense.actionedAt || expense.createdAt);
			return date.getFullYear() === year && date.getMonth() === month - 1; // month is 1-based
		});

		if (filtered.length === 0) return 0;

		const target = new Date(year, month - 1, 0);
		const total = totalInCurrency(filtered, currency);

		return Math.round((total / target.getDate()) * 100) / 100;
	}

	function getMonthlyAverageForYear(currency: string, year: number): number {
		const filtered = appState.expenses.filter((expense) => {
			const date = new Date(expense.actionedAt || expense.createdAt);
			return date.getFullYear() === year;
		});

		if (filtered.length === 0) return 0;

		const total = totalInCurrency(filtered, currency);

		return Math.round((total / 12) * 100) / 100;
	}

	let value = $state<DateRange>({
		start: today(getLocalTimeZone()).set({ day: 0 }),
		end: today(getLocalTimeZone())
	});

	function resetToThisMonth() {
		value.start = today(getLocalTimeZone()).set({ day: 0 });
		value.end = today(getLocalTimeZone());

		toast.success('Reset date range to this month.');
	}

	function setPreviousMonth() {
		if (!value.start || !value.end) {
			return resetToThisMonth();
		}

		value.start = value.start.set({ day: 0 }).subtract({ months: 1 });
		value.end = value.end.set({ day: 0 }).subtract({ days: 1 });

		toast.success('Set date range to previous month.');
	}

	function setNextMonth() {
		if (!value.start || !value.end) {
			return resetToThisMonth();
		}

		value.start = value.start.set({ day: 0 }).add({ months: 1 });
		value.end = value.end.set({ day: 0 }).add({ months: 2 }).subtract({ days: 1 });

		toast.success('Set date range to next month.');
	}

	let filteredExpensesByDateRange = $derived(
		appState.expenses.filter((x) => {
			var start = value.start?.toDate(getLocalTimeZone());
			var end = value.end?.toDate(getLocalTimeZone());

			// When interactively selecting the date range from the UI, the `end` will be temporarily undefined when the selection is pending
			if (!start || !end) return true;

			var actionedAt = new Date(x.actionedAt);
			return start <= actionedAt && actionedAt <= end;
		})
	);

	// Table-only filters (category, account, amount range) — deliberately kept separate from
	// filteredExpensesByDateRange so the Visualizations tab charts are unaffected by them.
	let selectedCategories = $state<string[]>([]);
	let selectedAccounts = $state<string[]>([]);
	let minAmount = $state<number | null>();
	let maxAmount = $state<number | null>();

	// Category/account names aren't guaranteed unique (e.g. duplicate categories from typos), so
	// dedupe before turning them into filter options — the multi-select filter keys on `value`.
	let categoryOptions = $derived(
		Array.from(new Set(appState.categories.map((category) => category.name))).map((name) => ({
			value: name,
			label: name
		}))
	);
	let accountOptions = $derived([
		...Array.from(new Set(appState.accounts.map((account) => account.name))).map((name) => ({
			value: name,
			label: name
		})),
		{ value: '', label: 'No account' }
	]);

	let tableExpenses = $derived(
		filteredExpensesByDateRange.filter((x) => {
			if (selectedCategories.length && !selectedCategories.includes(x.categoryName ?? '')) {
				return false;
			}
			if (selectedAccounts.length && !selectedAccounts.includes(x.accountName ?? '')) {
				return false;
			}
			if (minAmount != null && x.amount < minAmount) return false;
			if (maxAmount != null && x.amount > maxAmount) return false;
			return true;
		})
	);

	let hasActiveTableFilters = $derived(
		selectedCategories.length > 0 ||
			selectedAccounts.length > 0 ||
			minAmount != null ||
			maxAmount != null
	);

	function resetTableFilters() {
		selectedCategories = [];
		selectedAccounts = [];
		minAmount = undefined;
		maxAmount = undefined;
	}

	let rowSelection = $state<RowSelectionState>({});
	let selectedExpenseIds = $derived(
		Object.entries(rowSelection)
			.filter(([, selected]) => selected)
			.map(([id]) => id)
	);

	function formatRange(start: DateValue, end: DateValue) {
		return formatDateRange(start.toDate(getLocalTimeZone()), end.toDate(getLocalTimeZone()), {
			includeTime: false
		});
	}

	let categoryCountRaw = $derived(
		appState.categories.map((category) => {
			const count = filteredExpensesByDateRange.filter(
				(expense) => expense.categoryName === category.name
			).length;
			return { category: category.name, count };
		})
	);

	let categoryCountData = $derived.by(() => {
		const categoryData = categoryCountRaw.filter((x) => x.count != 0);

		categoryData.sort((a, b) => b.count - a.count);

		const topCategories = categoryData.slice(0, appState.settings.pieChartDisplayTop);
		const otherCount = categoryData
			.slice(appState.settings.pieChartDisplayTop)
			.reduce((acc, curr) => acc + curr.count, 0);
		return [
			...topCategories.map((cat, index) => ({ ...cat, color: `var(--chart-${index + 1})` })),
			...(otherCount ? [{ category: 'Other', count: otherCount, color: 'var(--color-other)' }] : [])
		];
	});

	let categoryCostData = $derived.by(() => {
		const categoryData = appState.categories.map((category) => {
			const cost = totalInCurrency(
				filteredExpensesByDateRange.filter((expense) => expense.categoryName === category.name),
				chartCurrency
			);
			return { category: category.name, cost };
		});

		categoryData.sort((a, b) => b.cost - a.cost);

		const topCategories = categoryData
			.filter((x) => x.cost != 0)
			.slice(0, appState.settings.pieChartDisplayTop);
		const otherCount = categoryData
			.slice(appState.settings.pieChartDisplayTop)
			.reduce((acc, curr) => acc + curr.cost, 0);
		return [
			...topCategories.map((cat, index) => ({ ...cat, color: `var(--chart-${index + 1})` })),
			...(otherCount ? [{ category: 'Other', cost: otherCount, color: 'var(--color-other)' }] : [])
		];
	});
</script>

<div class="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
	<div class="px-4 lg:px-6">
		<div class="max-w-4xl space-y-2">
			<h1 class="text-xl font-bold">Expenses</h1>
			<p class="text-sm text-muted-foreground">
				Track your spending with a sortable expense table, category filters, and summary totals.
			</p>
		</div>
	</div>

	{#snippet trendCard(card: {
		description: string;
		current: number;
		previous: number;
		currency: string;
		trendSuffix: string;
		comparedTo: string;
	})}
		{@const change = calculatePercentageChange(card.current, card.previous)}
		{@const trend = getTrendDescription(change, card.trendSuffix)}
		<StatCard
			description={card.description}
			value={formatCurrency(card.current, card.currency)}
			trendDirection={trend.direction}
			badgeText="{change > 0 ? '+' : ''}{change.toFixed(1)}%"
			footerText={trend.text}
			footerSubText="vs {formatCurrency(card.previous, card.currency)} {card.comparedTo}"
		/>
	{/snippet}

	<CurrencyPanels {currencies}>
		{#snippet moneyCards(currency)}
			{@render trendCard({
				description: 'Spending',
				current: getTotalSpent(currency, isCurrentMonth),
				previous: getTotalSpent(currency, isLastMonth),
				currency,
				trendSuffix: 'last month',
				comparedTo: 'last month'
			})}
			{@render trendCard({
				description: "Today's spending",
				current: getTotalSpent(currency, isToday),
				previous: getTotalSpent(currency, isYesterday),
				currency,
				trendSuffix: 'vs yesterday',
				comparedTo: 'yesterday'
			})}
			{@render trendCard({
				description: 'Average daily spendings',
				current: getAverageForMonth(currency, now.getFullYear(), now.getMonth() + 1),
				previous: getAverageForMonth(
					currency,
					lastMonthDate.getFullYear(),
					lastMonthDate.getMonth() + 1
				),
				currency,
				trendSuffix: 'this month',
				comparedTo: 'last month'
			})}
			{@render trendCard({
				description: 'Average monthly spendings',
				current: getMonthlyAverageForYear(currency, now.getFullYear()),
				previous: getMonthlyAverageForYear(currency, now.getFullYear() - 1),
				currency,
				trendSuffix: 'this year',
				comparedTo: 'last year'
			})}
		{/snippet}

		{#snippet sharedCards()}
			<StatCard
				description="Total expenses recorded"
				value={appState.expenses.length.toString()}
				trendDirection="up"
				badgeText="All-time"
				footerText="Accumulated over time"
				footerSubText="Across all recorded expenses"
			/>

			<StatCard
				description="Expenses logged this month"
				value={appState.expenses
					.filter((expense) => isCurrentMonth(expense.actionedAt))
					.length.toString()}
				trendDirection={getTrendDescription(
					calculatePercentageChange(
						appState.expenses.filter((expense) => isCurrentMonth(expense.actionedAt)).length,
						appState.expenses.filter((expense) => isLastMonth(expense.actionedAt)).length
					),
					'this month'
				).direction}
				badgeText="{calculatePercentageChange(
					appState.expenses.filter((expense) => isCurrentMonth(expense.actionedAt)).length,
					appState.expenses.filter((expense) => isLastMonth(expense.actionedAt)).length
				) > 0
					? '+'
					: ''}{calculatePercentageChange(
					appState.expenses.filter((expense) => isCurrentMonth(expense.actionedAt)).length,
					appState.expenses.filter((expense) => isLastMonth(expense.actionedAt)).length
				).toFixed(1)}%"
				footerText={getTrendDescription(
					calculatePercentageChange(
						appState.expenses.filter((expense) => isCurrentMonth(expense.actionedAt)).length,
						appState.expenses.filter((expense) => isLastMonth(expense.actionedAt)).length
					),
					'this month'
				).text}
				footerSubText="vs {appState.expenses.filter((expense) => isLastMonth(expense.actionedAt))
					.length} logged last month"
			/>
		{/snippet}
	</CurrencyPanels>

	<Tabs.Root value="records" class="gap-4">
		<div class="flex items-center justify-between px-4 lg:px-6">
			<Tabs.List>
				<Tabs.Trigger value="records">Records</Tabs.Trigger>
				<Tabs.Trigger value="visualizations">Visualizations</Tabs.Trigger>
			</Tabs.List>
			<div class="flex items-center gap-2">
				<ButtonGroup.Root>
					<Button variant="outline" size="icon" onclick={setPreviousMonth}>
						<ArrowBigLeft />
					</Button>
					<Popover.Root>
						<Popover.Trigger id="{id}-dates">
							{#snippet child({ props })}
								<Button {...props} variant="outline" class="w-56 justify-between font-normal">
									{#if value?.start && value?.end}
										{formatRange(value.start, value.end)}
									{:else}
										Select date
									{/if}
									<ChevronDownIcon />
								</Button>
							{/snippet}
						</Popover.Trigger>
						<Popover.Content class="w-auto overflow-hidden p-0" align="start">
							<RangeCalendar bind:value captionLayout="dropdown" />
						</Popover.Content>
					</Popover.Root>
					<Button variant="outline" size="icon" onclick={setNextMonth}>
						<ArrowBigRight />
					</Button>
					<Button variant="outline" size="icon" onclick={resetToThisMonth}>
						<RefreshCcw />
					</Button>
				</ButtonGroup.Root>
			</div>
		</div>

		<Tabs.Content value="records" class="flex flex-col gap-4">
			<div class="px-4 lg:px-6">
				{#snippet tableControls()}
					<MultiSelectFilter
						title="Category"
						options={categoryOptions}
						bind:selected={selectedCategories}
					/>
					<MultiSelectFilter
						title="Account"
						options={accountOptions}
						bind:selected={selectedAccounts}
					/>
					<NumberRangeFilter title="Amount" bind:min={minAmount} bind:max={maxAmount} />
					{#if hasActiveTableFilters}
						<Button variant="ghost" size="sm" onclick={resetTableFilters}>Reset filters</Button>
					{/if}
				{/snippet}
				<BulkActionsToolbar
					selectedIds={selectedExpenseIds}
					onCleared={() => (rowSelection = {})}
				/>
				<DataTable
					data={tableExpenses}
					{columns}
					controls={tableControls}
					enableRowSelection
					getRowId={(expense) => expense.id}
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
				<CategoryCount chartData={categoryCountData} />
				<CategoryCost chartData={categoryCostData} currency={chartCurrency} />
				<TotalByMonth chartData={monthlyExpense} currency={chartCurrency} />
				<DailySpending chartData={dailySpending} currency={chartCurrency} />
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>
