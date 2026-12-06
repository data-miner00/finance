<script lang="ts">
	import { type CalendarDate, getLocalTimeZone, today } from '@internationalized/date';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';

	import { Button } from '$lib/components/ui/button/index.js';
	import Calendar from '$lib/components/ui/calendar/calendar.svelte';
	import * as Popover from '$lib/components/ui/popover/index.js';

	let { id, value = $bindable() }: { id: string; value?: CalendarDate } = $props();

	let open = $state(false);
</script>

<Popover.Root bind:open>
	<Popover.Trigger {id}>
		{#snippet child({ props })}
			<Button {...props} variant="outline" class="justify-between font-normal">
				{value ? value.toDate(getLocalTimeZone()).toLocaleDateString() : 'Select date'}
				<ChevronDownIcon />
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content class="w-auto overflow-hidden p-0" align="start">
		<Calendar
			type="single"
			bind:value
			captionLayout="dropdown"
			onValueChange={() => {
				open = false;
			}}
			maxValue={today(getLocalTimeZone())}
		/>
	</Popover.Content>
</Popover.Root>
