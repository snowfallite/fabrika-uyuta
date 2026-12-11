<script lang="ts">
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Clock from '@lucide/svelte/icons/clock';
	import Mail from '@lucide/svelte/icons/mail';
	import MapPin from '@lucide/svelte/icons/map-pin';
	import Phone from '@lucide/svelte/icons/phone';
	import { Button } from '$lib/components/ui/button';
	import { Section } from '$lib/components/ui/section';
	import { CONTACTS } from '$lib/content/home';
	import { openFromLink } from '$lib/features/lead-form/dialog.svelte';
	import MaxLogo from '$lib/icons/MaxLogo.svelte';
	import VkLogo from '$lib/icons/VkLogo.svelte';
	import type { SiteSettings } from '$lib/types';

	interface Props {
		settings: SiteSettings;
	}

	let { settings }: Props = $props();

	const card = 'glass rounded-[1.5rem] p-6';
	const label = 'mb-1.5 text-xs font-medium tracking-widest text-muted-foreground uppercase';
	// Sans for data: phone digits and hours stay legible and easy to copy.
	const value = 'text-lg font-medium break-words text-primary';
	// Brand cards (tech.md, 11): white on the brand colour, text from 24px up,
	// because white on --brand-vk gives 4.1:1 and passes AA as large text only.
	const brandCard = 'flex h-full items-center rounded-[1.5rem] p-6 text-brand-foreground';
	const brandName = 'text-2xl leading-tight font-medium';
</script>

<Section id="contacts" title={CONTACTS.title} subtitle={CONTACTS.eyebrow} tone="muted">
	<p class="-mt-4 mb-8 max-w-xl leading-relaxed text-muted-foreground">{CONTACTS.text}</p>
	<!-- Empty settings fields hide their cards (tech.md, S2-10 AC3). -->
	{#if settings.vk_url || settings.max_phone}
		<ul class="mb-4 grid gap-4 sm:grid-cols-2 md:mb-6 md:gap-6">
			{#if settings.vk_url}
				<li>
					<a
						href={settings.vk_url}
						class="{brandCard} lift-hover gap-2 bg-brand-vk focus-visible:outline-brand-foreground"
						rel="noopener external"
						target="_blank"
					>
						<VkLogo class="size-16 shrink-0" />
						<span class={brandName}>{CONTACTS.vk}</span>
						<ArrowUpRight class="ml-auto size-7 shrink-0" aria-hidden="true" />
					</a>
				</li>
			{/if}
			{#if settings.max_phone}
				<li class="{brandCard} gap-5 bg-linear-to-br from-brand-max to-brand-max-accent">
					<MaxLogo class="ml-2 size-9 shrink-0" />
					<div>
						<p class={brandName}>{CONTACTS.max}</p>
						<!-- MAX has no profile URL keyed by number, so the number stays text (tech.md, v8). -->
						<p class="text-xl">{settings.max_phone_display}</p>
					</div>
				</li>
			{/if}
		</ul>
	{/if}
	<ul class="grid gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-4">
		{#if settings.phone}
			<li class={card}>
				<Phone class="mb-4 size-6 text-primary" aria-hidden="true" />
				<p class={label}>{CONTACTS.phone}</p>
				<a href="tel:{settings.phone}" class="{value} hover:underline">{settings.phone_display}</a>
			</li>
		{/if}
		{#if settings.email}
			<li class={card}>
				<Mail class="mb-4 size-6 text-primary" aria-hidden="true" />
				<p class={label}>{CONTACTS.email}</p>
				<a href="mailto:{settings.email}" class="{value} hover:underline">{settings.email}</a>
			</li>
		{/if}
		{#if settings.address}
			<li class={card}>
				<MapPin class="mb-4 size-6 text-primary" aria-hidden="true" />
				<p class={label}>{CONTACTS.address}</p>
				<p class={value}>{settings.address}</p>
				{#if settings.map_url}
					<a
						href={settings.map_url}
						class="mt-1 inline-block py-2 text-sm font-medium text-primary underline underline-offset-2"
						rel="noopener external"
						target="_blank">{CONTACTS.map}</a
					>
				{/if}
			</li>
		{/if}
		{#if settings.work_hours}
			<li class={card}>
				<Clock class="mb-4 size-6 text-primary" aria-hidden="true" />
				<p class={label}>{CONTACTS.hours}</p>
				<p class={value}>{settings.work_hours}</p>
			</li>
		{/if}
		{#if settings.service_cities.length > 0}
			<!-- v21: the wide card keeps the whole list on one row under the four contact cards. -->
			<li class="{card} sm:col-span-2 lg:col-span-4">
				<MapPin class="mb-4 size-6 text-primary" aria-hidden="true" />
				<p class={label}>{CONTACTS.cities}</p>
				<p class={value}>{settings.service_cities.join(', ')}</p>
			</li>
		{/if}
	</ul>
	{#if settings.social_links.length > 0}
		<ul class="mt-6 flex flex-wrap gap-3">
			{#each settings.social_links as link (link.url)}
				<li>
					<a
						href={link.url}
						class="inline-flex rounded-full px-4 py-2 text-sm font-medium text-primary glass"
						rel="noopener external"
						target="_blank">{link.label}</a
					>
				</li>
			{/each}
		</ul>
	{/if}
	<div class="mt-8">
		<Button href="/lead" onclick={(event: MouseEvent) => openFromLink(event)}>
			{CONTACTS.cta}
			<ArrowUpRight
				class="transition-transform group-hover/button:translate-x-1 group-hover/button:-translate-y-1"
				aria-hidden="true"
			/>
		</Button>
	</div>
</Section>
