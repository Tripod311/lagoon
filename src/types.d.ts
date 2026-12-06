declare global {
	type ShipFunction = (reqId: number, method: string, payload: string) => Promise<void>;
	type DoneFunction = (diff: string) => void;
	type ErrFunction = (err: string) => void;

	interface LagoonIsolate {
		constructor: (
			max_stack_kb: number,
			memory_limit_kb: number,
			max_ticks: number,
			kv_snapshot: string,
			host_ship: ShipFunction,
			host_on_done: DoneFunction,
			host_on_err: ErrFunction
		) => void;
		free: () => void;
		eval: (code: string) => void;
		reject: (req_id: number, error_msg: string) => void;
    	resolve: (req_id: number, result_json: string) => void;
	}

	type CreateIsolateFunction = (
		max_stack_kb: number,
		memory_limit_kb: number,
		max_ticks: number,
		kv_snapshot: string,
		host_ship: ShipFunction,
		host_on_done: DoneFunction,
		host_on_err: ErrFunction
	) => LagoonIsolate;
}

export {};