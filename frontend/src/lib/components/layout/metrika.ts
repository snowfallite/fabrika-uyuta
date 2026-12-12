type YmQueue = ((...args: unknown[]) => void) & { a?: unknown[][]; l?: number };
type WindowWithYm = Window & typeof globalThis & { ym?: YmQueue };

/** Goals of tech.md, section 11. The owner creates them in Metrika with these identifiers. */
type GoalName = 'lead_submit' | 'phone_click';

/** Puts the counter tag on the page and returns the cleanup; tests pass their own loader. */
type TagLoader = (src: string) => () => void;

const TAG_SRC = 'https://mc.yandex.ru/metrika/tag.js';

// The counter the goals report to. Zero means no counter, and then trackGoal stays quiet.
let counterId = 0;

function appendScript(src: string): () => void {
	const script = document.createElement('script');
	script.src = src;
	script.async = true;
	document.head.append(script);
	return () => script.remove();
}

/**
 * The official Yandex.Metrika snippet rewritten as module code: the tag is created here,
 * so the page carries no inline script and CSP needs no nonce (tech.md, 10.2).
 * The loader is a parameter because a unit test must not reach mc.yandex.ru (tech.md, 17).
 * Returns the cleanup that removes the tag again and silences the goals.
 */
export function startMetrika(id: number, load: TagLoader = appendScript): () => void {
	const target = window as WindowWithYm;
	if (!target.ym) {
		const queue: YmQueue = (...args: unknown[]) => {
			queue.a = queue.a ?? [];
			queue.a.push(args);
		};
		queue.l = Date.now();
		target.ym = queue;
	}
	target.ym(id, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true });
	counterId = id;
	const unload = load(TAG_SRC);
	return () => {
		counterId = 0;
		unload();
	};
}

/**
 * Reports a goal to the running counter (tech.md, 11). Without a counter it does nothing:
 * an empty PUBLIC_YANDEX_METRIKA_ID leaves the site without analytics, and the callers stay
 * as they are. Only the name of the event travels, never a field of the lead (tech.md, 13.2).
 */
export function trackGoal(name: GoalName): void {
	const target = window as WindowWithYm;
	if (counterId === 0 || !target.ym) return;
	target.ym(counterId, 'reachGoal', name);
}
