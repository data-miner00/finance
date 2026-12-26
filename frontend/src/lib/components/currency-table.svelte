<script lang="ts">
	import { formatCurrency, isCurrentMonth } from '$lib';
	import * as Card from '$lib/components/ui/card/index.js';
	import * as Table from '$lib/components/ui/table/index.js';
	import { defaultAndRecentCurrencies, netByCurrency } from '$lib/currency';
	import { appState } from '$lib/states.svelte';

	let currencies = $derived(
		defaultAndRecentCurrencies(
			[...appState.expenses, ...appState.incomes],
			appState.settings.defaultCurrency,
			new Date()
		)
	);

	let rows = $derived(
		netByCurrency(
			appState.incomes.filter((income) => isCurrentMonth(income.actionedAt ?? income.createdAt)),
			appState.expenses.filter((expense) =>
				isCurrentMonth(expense.actionedAt ?? expense.createdAt)
			),
			currencies
		)
	);
</script>

{#if rows.length > 1}
	<div class="px-4 lg:px-6">
		<Card.Root>
			<Card.Header>
				<Card.Title>This month by currency</Card.Title>
				<Card.Description>Original amounts, not converted</Card.Description>
			</Card.Header>
			<Card.Content>
				<Table.Root class="text-xs *:*:*:px-1 sm:text-sm sm:*:*:*:px-2">
					<Table.Header>
						<Table.Row>
							<Table.Head><span class="max-sm:sr-only">Currency</span></Table.Head>
							<Table.Head class="text-right">Income</Table.Head>
							<Table.Head class="text-right">Expense</Table.Head>
							<Table.Head class="text-right">Net</Table.Head>
						</Table.Row>
					</Table.Header>
					<Table.Body>
						{#each rows as { currency, income, expense, net } (currency)}
							<Table.Row class="tabular-nums">
								<Table.Cell class="font-medium">{currency}</Table.Cell>
								<Table.Cell class="text-right">{formatCurrency(income, currency)}</Table.Cell>
								<Table.Cell class="text-right">{formatCurrency(expense, currency)}</Table.Cell>
								<Table.Cell class="text-right font-medium {net < 0 ? 'text-destructive' : ''}">
									{formatCurrency(net, currency)}
								</Table.Cell>
							</Table.Row>
						{/each}
					</Table.Body>
				</Table.Root>
			</Card.Content>
		</Card.Root>
	</div>
{/if}
