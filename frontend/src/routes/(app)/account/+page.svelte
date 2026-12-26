<script lang="ts">
	import { onMount } from 'svelte';

	import { formatCurrency } from '$lib';
	import CurrencyPanels from '$lib/components/custom/currency/currency-panels.svelte';
	import DataTable from '$lib/components/data-table-revamp.svelte';
	import StatCard from '$lib/components/stat-card.svelte';
	import { convertTotalTo, foreignCurrenciesIn, totalInCurrency } from '$lib/currency';
	import { type Account, AccountType } from '$lib/services';
	import { appState } from '$lib/states.svelte';

	import { type AccountRow, columns } from './data-table/column';

	onMount(() => {
		appState.pageTitle = 'Accounts';
		appState.currentPage = 'account';
	});

	let defaultCurrency = $derived(appState.settings.defaultCurrency);
	let currencies = $derived.by(() => {
		const foreign = foreignCurrenciesIn(appState.accounts, defaultCurrency);
		const usesDefault = appState.accounts.some((a) => a.currency === defaultCurrency);
		return usesDefault || foreign.length === 0 ? [defaultCurrency, ...foreign] : foreign;
	});

	let usesManyCurrencies = $derived(currencies.length > 1);

	function getTotalBalance(currency: string, isIncluded: (account: Account) => boolean): number {
		return totalInCurrency(
			appState.accounts
				.filter(isIncluded)
				.map((account) => ({ currency: account.currency, amount: account.balance })),
			currency
		);
	}

	function getYearToDateSpend(account: Account) {
		const currentYear = new Date().getFullYear();
		return convertTotalTo(
			appState.expenses.filter(
				(expense) =>
					expense.accountId === account.id &&
					new Date(expense.actionedAt ?? expense.createdAt).getFullYear() === currentYear
			),
			account.currency,
			appState.settings.exchangeRates,
			defaultCurrency
		);
	}

	let accountRows = $derived<AccountRow[]>(
		appState.accounts.map((account) => {
			const { total: spentThisYear, missingCurrencies } = getYearToDateSpend(account);
			const annualSpendProgress =
				account.annualSpendTarget != null && account.annualSpendTarget > 0
					? (spentThisYear / account.annualSpendTarget) * 100
					: null;
			return { ...account, spentThisYear, annualSpendProgress, missingCurrencies };
		})
	);
</script>

<div class="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
	<div class="px-4 lg:px-6">
		<div class="max-w-4xl space-y-2">
			<h1 class="text-xl font-bold">Accounts</h1>
			<p class="text-sm text-muted-foreground">
				Manage your financial accounts and view their balances.
			</p>
		</div>
	</div>

	<CurrencyPanels
		{currencies}
		sharedGridClass="grid-cols-1 @xl/main:grid-cols-2 @5xl/main:grid-cols-4"
	>
		{#snippet moneyCards(currency)}
			<StatCard
				description="Savings"
				value={formatCurrency(
					getTotalBalance(currency, (account) => account.type !== AccountType.CreditCard),
					currency
				)}
				badgeText="Current Total"
				trendDirection="up"
				footerText="Accumulated over time"
				footerSubText={usesManyCurrencies ? `Across ${currency} accounts` : 'Across all accounts'}
			/>

			<StatCard
				description="Credit Card Bills"
				value={formatCurrency(
					getTotalBalance(currency, (account) => account.type === AccountType.CreditCard),
					currency
				)}
				badgeText="Current Bill"
				trendDirection="up"
				footerText="Accumulated over time"
				footerSubText={usesManyCurrencies
					? `Across ${currency} credit cards`
					: 'Across credit cards'}
			/>
		{/snippet}

		{#snippet sharedCards()}
			<StatCard
				description="Total Accounts"
				value={appState.accounts.length + ' Accounts'}
				badgeText="Accounts"
				trendDirection="up"
				footerText="Count YTD"
				footerSubText="Across all accounts"
			/>
		{/snippet}
	</CurrencyPanels>

	<div class="px-4 lg:px-6">
		<DataTable data={accountRows} {columns} />
	</div>
</div>
