import { Lagoon } from './wasm_node/lagoon_isolate.js';

export function createIsolate(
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
