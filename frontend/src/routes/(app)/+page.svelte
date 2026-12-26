<script lang="ts">
	import { onMount } from 'svelte';

	import { daysAgo } from '$lib';
	import ChartAreaInteractive, {
		LONGEST_RANGE_DAYS
	} from '$lib/components/chart-area-interactive.svelte';
	import CurrencyTable from '$lib/components/currency-table.svelte';
	import DataTable from '$lib/components/data-table.svelte';
	import SectionCards from '$lib/components/section-cards.svelte';
	import SmartInsights from '$lib/components/smart-insights.svelte';
	import { convertRecords, totalInCurrency } from '$lib/currency';
	import { appState } from '$lib/states.svelte';

	onMount(() => {
		appState.pageTitle = 'Dashboard';
		appState.currentPage = 'dashboard';
	});

	let convertedExpenses = $derived(
		convertRecords(
			appState.expenses,
			appState.settings.exchangeRates,
			appState.settings.defaultCurrency
		)
	);
	let chartData = $derived(
		Object.values(
			Object.groupBy(convertedExpenses, (e) => new Date(e.actionedAt).toDateString())
		).map((sameDay = []) => ({
			date: new Date(sameDay[0].actionedAt),
			expense: totalInCurrency(sameDay, appState.settings.defaultCurrency)
		}))
	);
	let expensesInChart = $derived(
		appState.expenses.filter((e) => new Date(e.actionedAt) >= daysAgo(LONGEST_RANGE_DAYS))
	);
</script>

<div class="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
	<SectionCards {expensesInChart} />
	<CurrencyTable />
	<SmartInsights {convertedExpenses} />
	<div class="px-4 lg:px-6">
		<ChartAreaInteractive {chartData} currency={appState.settings.defaultCurrency} />
	</div>
	<DataTable />
</div>
