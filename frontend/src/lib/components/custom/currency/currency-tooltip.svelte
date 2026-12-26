<script lang="ts">
	import { formatCurrency } from '$lib';
	import * as Chart from '$lib/components/ui/chart/index.js';

	let { currency }: { currency: string } = $props();
</script>

<Chart.Tooltip hideLabel>
	{#snippet formatter({ value, name, item })}
		<div
			class="size-2.5 shrink-0 rounded-[2px]"
			style="background-color: {item.config?.color || item.color}"
		></div>
		<div class="flex flex-1 items-center justify-between gap-2 leading-none">
			<span class="text-muted-foreground">{name}</span>
			<span class="font-mono font-medium text-foreground tabular-nums">
				{formatCurrency(Number(value), currency)}
			</span>
		</div>
	{/snippet}
</Chart.Tooltip>
