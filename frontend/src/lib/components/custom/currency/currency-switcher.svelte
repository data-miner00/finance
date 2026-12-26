<script lang="ts">
	import * as ToggleGroup from '$lib/components/ui/toggle-group/index.js';

	type Props = { currencies: string[]; value: string };

	let { currencies, value = $bindable() }: Props = $props();

	const labelId = $props.id();
</script>

{#if currencies.length > 1}
	<div class="flex items-center gap-3 px-4 lg:px-6">
		<span id={labelId} class="text-sm text-muted-foreground">Show amounts in</span>
		<ToggleGroup.Root
			type="single"
			variant="outline"
			aria-labelledby={labelId}
			class="*:data-[slot=toggle-group-item]:!px-4"
			bind:value={
				() => value,
				(next) => {
					if (next) value = next;
				}
			}
		>
			{#each currencies as currency (currency)}
				<ToggleGroup.Item value={currency}>{currency}</ToggleGroup.Item>
			{/each}
		</ToggleGroup.Root>
	</div>
{/if}
