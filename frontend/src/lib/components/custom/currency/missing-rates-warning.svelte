<script lang="ts">
	import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';

	import { resolve } from '$app/paths';
	import * as Alert from '$lib/components/ui/alert/index.js';

	let { currencies }: { currencies: string[] } = $props();

	const listFormatter = new Intl.ListFormat('en');
</script>

{#if currencies.length > 0}
	<div class="px-4 lg:px-6">
		<Alert.Root>
			<TriangleAlertIcon />
			<Alert.Title>No exchange rate for {listFormatter.format(currencies)}</Alert.Title>
			<Alert.Description>
				<p>
					Amounts without a rate are left out of converted figures.
					<a href={resolve('/settings/currency')} class="underline underline-offset-4">
						Set exchange rates
					</a>
				</p>
			</Alert.Description>
		</Alert.Root>
	</div>
{/if}
