<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';

	import { Button } from '$lib/components/ui/button/index.js';
	import * as InputGroup from '$lib/components/ui/input-group/index.js';
	import * as Label from '$lib/components/ui/label/index.js';
	import * as Select from '$lib/components/ui/select/index.js';
	import Separator from '$lib/components/ui/separator/separator.svelte';
	import { CURRENCIES, CURRENCY_LABELS, type CurrencyCode } from '$lib/constants/currencies';
	import {
		changedExchangeRateValues,
		exchangeRateKey,
		findExchangeRate,
		foreignCurrenciesIn,
		isInvalidRate
	} from '$lib/currency';
	import { parseSettings, saveSettings, toSettingsValues } from '$lib/services';
	import { appState } from '$lib/states.svelte';

	async function saveChanges() {
		if (rateRows.some((row) => row.isInvalid)) {
			toast.error('Fix the highlighted exchange rates first');
			return;
		}

		try {
			const updated = await saveSettings({
				values: {
					...toSettingsValues({ defaultCurrency: tempDefaultCurrency }),
					...changedExchangeRateValues(rateDrafts, appState.settings.exchangeRates)
				}
			});
			appState.settings = parseSettings(updated);
			rateDrafts = {};
			toast.success('Settings saved');
		} catch {
			toast.error('Failed to save settings');
		}
	}

	onMount(() => {
		appState.pageTitle = 'Currency Settings';
		appState.currentPage = 'settings';
	});

	let tempDefaultCurrency = $derived(appState.settings.defaultCurrency);
	let rateDrafts = $state<Record<string, string>>({});
	let typingRateKey = $state<string | null>(null);

	let rateRows = $derived(
		foreignCurrenciesIn(
			[...appState.expenses, ...appState.incomes, ...appState.accounts],
			tempDefaultCurrency
		).map((currency) => {
			const key = exchangeRateKey(currency, tempDefaultCurrency);
			const saved = findExchangeRate(
				appState.settings.exchangeRates,
				currency,
				tempDefaultCurrency
			);
			const text = rateDrafts[key] ?? saved?.rateText ?? '';
			return { key, currency, text, setAt: saved?.setAt, isInvalid: isInvalidRate(text) };
		})
	);

	function typeRate(key: string, text: string) {
		rateDrafts[key] = text;
		typingRateKey = key;
	}

	function formatDate(date: Date): string {
		return date.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
	}
</script>

<h1 class="text-2xl font-bold">Currency Settings</h1>

<p>Choose your default currency and set exchange rates for the other currencies you use.</p>

<section class="mt-6 max-w-sm">
	<Label.Root class="mb-3" for="defaultCurrency">Default Currency</Label.Root>

	<Select.Root type="single" name="defaultCurrency" bind:value={tempDefaultCurrency}>
		<Select.Trigger id="defaultCurrency" class="mb-4 w-full">
			{CURRENCY_LABELS[tempDefaultCurrency as CurrencyCode] ?? tempDefaultCurrency}
		</Select.Trigger>
		<Select.Content>
			{#each CURRENCIES as code (code)}
				<Select.Item value={code} label={CURRENCY_LABELS[code]}>
					{CURRENCY_LABELS[code]}
				</Select.Item>
			{/each}
		</Select.Content>
	</Select.Root>

	<Separator class="my-6" />

	<h2 class="mb-1 text-lg font-semibold">Exchange Rates</h2>

	{#if rateRows.length === 0}
		<p class="mb-4 text-sm text-muted-foreground">
			You only use {tempDefaultCurrency} so far. Other currencies appear here once you use them in an
			expense, income or account.
		</p>
	{:else}
		<p class="mb-4 text-sm text-muted-foreground">
			Look up the latest rates and type them here. They stay the same until you change them.
		</p>

		{#each rateRows as row (row.key)}
			{@const showError = row.isInvalid && row.key !== typingRateKey}
			<div class="mb-4">
				<InputGroup.Root>
					<InputGroup.Input
						id={row.key}
						inputmode="decimal"
						autocomplete="off"
						placeholder="e.g. 3.30"
						aria-invalid={showError}
						aria-describedby="{row.key}-hint"
						bind:value={() => row.text, (text) => typeRate(row.key, text)}
						onblur={() => (typingRateKey = null)}
					/>
					<InputGroup.Addon>
						<Label.Root for={row.key} class="text-foreground">1 {row.currency} =</Label.Root>
					</InputGroup.Addon>
					<InputGroup.Addon align="inline-end">{tempDefaultCurrency}</InputGroup.Addon>
				</InputGroup.Root>
				<p
					id="{row.key}-hint"
					class="mt-1 text-sm {showError ? 'text-destructive' : 'text-muted-foreground'}"
				>
					{#if showError}
						Enter a rate above 0, like 3.30
					{:else if row.setAt}
						Set {formatDate(row.setAt)}
					{:else}
						No rate set
					{/if}
				</p>
			</div>
		{/each}
	{/if}

	<Separator class="my-6" />

	<div class="grid w-full gap-4">
		<Button size="sm" variant="outline" onclick={saveChanges}>Save Changes</Button>
	</div>
</section>
