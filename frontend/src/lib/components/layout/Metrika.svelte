<script lang="ts">
	import { startMetrika, trackGoal } from './metrika';

	interface Props {
		/** Counter number from PUBLIC_YANDEX_METRIKA_ID; empty leaves the site without analytics. */
		id: string;
	}

	let { id }: Props = $props();

	const counter = $derived(Number(id));
	const enabled = $derived(id !== '' && Number.isInteger(counter) && counter > 0);

	$effect(() => {
		if (!enabled) return;
		const stop = startMetrika(counter);
		// One handler for every tel: link of the site: the phone stands in the header, the mobile
		// menu, the contacts, the footer and the error alert of the form (tech.md, 11). Capture
		// phase, so a link that stops the event still counts as a call.
		const onclick = (event: MouseEvent) => {
			const target = event.target;
			if (target instanceof Element && target.closest('a[href^="tel:"]')) {
				trackGoal('phone_click');
			}
		};
		document.addEventListener('click', onclick, true);
		return () => {
			document.removeEventListener('click', onclick, true);
			stop();
		};
	});
</script>
