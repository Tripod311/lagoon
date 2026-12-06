import init, { Lagoon } from './wasm_web/lagoon_isolate.js';

let initPromise: Promise<unknown> | null = null;

export function ensureIsolateInit() {
	if (!initPromise) {
		const wasmUrl = new URL('./lagoon_isolate_bg.wasm', import.meta.url);
		initPromise = init({ module_or_path: wasmUrl }).catch((err) => {
			initPromise = null;
			throw err;
		});
	}
	return initPromise;
}

export function createIsolate (
	max_stack_kb: number,
	memory_limit_kb: number,
	max_ticks: number,
	kv_snapshot: string,
	host_ship: ShipFunction,
	host_on_done: DoneFunction,
	host_on_err: ErrFunction
) {
	return new Lagoon(
		max_stack_kb,
		memory_limit_kb,
		max_ticks,
		kv_snapshot,
		host_ship,
		host_on_done,
		host_on_err
	) as unknown as LagoonIsolate;
}
