<script lang="ts">
	import type { Snippet } from 'svelte';

	import { CURRENCY_LABELS, type CurrencyCode } from '$lib/constants/currencies';

	type Props = {
		currencies: string[];
		moneyCards: Snippet<[currency: string]>;
		sharedCards: Snippet;
		sharedGridClass?: string;
	};

	let {
		currencies,
		moneyCards,
		sharedCards,
		sharedGridClass = 'grid-cols-2 *:only:col-span-2 lg:grid-cols-4 lg:*:only:col-span-1'
	}: Props = $props();

	const cardStyles =
		'*:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs dark:*:data-[slot=card]:bg-card';
</script>

{#if currencies.length > 1}
	<div class="grid gap-4 px-4 lg:grid-cols-2 lg:px-6">
		{#each currencies as currency (currency)}
			<section class="@container" aria-labelledby="panel-{currency}">
				<h2 id="panel-{currency}" class="mb-3 font-semibold">
					{CURRENCY_LABELS[currency as CurrencyCode] ?? currency}
				</h2>
				<div class="grid gap-4 @md:grid-cols-2 {cardStyles}">
					{@render moneyCards(currency)}
				</div>
			</section>
		{/each}
	</div>
{/if}

<div class="grid gap-4 px-4 lg:px-6 {sharedGridClass} {cardStyles}">
	{#if currencies.length === 1}
		{@render moneyCards(currencies[0])}
	{/if}
	{@render sharedCards()}
</div>
