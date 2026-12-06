import Lagoon from "./common/lagoon.js";
import { ensureIsolateInit, createIsolate } from "./web_wrapper.js";

export async function createLagoon (
	task_default_timeout: number = 10_000,
	max_stack_kb: number = 256,
	memory_limit_kb: number = 8192,
	max_ticks: number = 5_000,
	beforeEach: string = "",
	afterEach: string = ""
): Promise<Lagoon> {
	await ensureIsolateInit();

	return new Lagoon(
		createIsolate as CreateIsolateFunction,
		task_default_timeout,
		max_stack_kb,
		memory_limit_kb,
		max_ticks,
		beforeEach,
		afterEach
	)
}