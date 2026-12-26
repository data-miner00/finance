<script lang="ts">
	import { calculatePercentageChange, formatCurrency, getTrendDescription } from '$lib';
	import StatCard from '$lib/components/stat-card.svelte';

	type Props = {
		description: string;
		current: number;
		previous: number;
		currency: string;
		trendSuffix: string;
		comparedTo: string;
	};

	let { description, current, previous, currency, trendSuffix, comparedTo }: Props = $props();

	let change = $derived(calculatePercentageChange(current, previous));
	let trend = $derived(getTrendDescription(change, trendSuffix));
</script>

<StatCard
	{description}
	value={formatCurrency(current, currency)}
	trendDirection={trend.direction}
	badgeText="{change > 0 ? '+' : ''}{change.toFixed(1)}%"
	footerText={trend.text}
	footerSubText="vs {formatCurrency(previous, currency)} {comparedTo}"
/>
