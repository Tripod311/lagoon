import Lagoon from "./common/lagoon.js";
import { createIsolate } from "./node_wrapper.js";

export function createLagoon (
	task_default_timeout: number = 10_000,
	max_stack_kb: number = 256,
	memory_limit_kb: number = 8192,
	max_ticks: number = 5_000,
	beforeEach: string = "",
	afterEach: string = ""
): Lagoon {
	return new Lagoon(
		createIsolate,
		task_default_timeout,
		max_stack_kb,
		memory_limit_kb,
		max_ticks,
		beforeEach,
		afterEach
	)
}