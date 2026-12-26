<script lang="ts">
	import * as Select from '$lib/components/ui/select/index.js';
	import { CURRENCIES, CURRENCY_LABELS, type CurrencyCode } from '$lib/constants/currencies';

	type Props = {
		id: string;
		value: string;
	};

	let { id, value = $bindable() }: Props = $props();
</script>

<Select.Root type="single" name="currency" bind:value>
	<Select.Trigger {id} class="w-full">
		{CURRENCY_LABELS[value as CurrencyCode] ?? value}
	</Select.Trigger>
	<Select.Content>
		{#each CURRENCIES as code (code)}
			<Select.Item value={code} label={CURRENCY_LABELS[code]}>
				{CURRENCY_LABELS[code]}
			</Select.Item>
		{/each}
	</Select.Content>
</Select.Root>
