import State from "./state.js";

type ShipListener = (payload: any, metadata?: any) => Promise<void> | void;
interface Task {
	code: string;
	args: Record<string, any>;
	timeout: number;
	promiseResolve: () => void,
	promiseReject: (err: any) => void,
	metadata?: any
}

function wrapAsync(beforeEach: string, afterEach: string, code: string) {
	return `(async () => {
			${beforeEach}
			${code}
			${afterEach}
		})()
		.then(() => __onDone())
		.catch((err) => __onError(err?.stack || String(err)));`;
}

export default class Lagoon {
	private createIsolate: CreateIsolateFunction;
	public state: State;
	protected shipListeners: Record<string, ShipListener> = {};
	protected beforeEach: string;
	protected afterEach: string;
	protected max_stack_kb: number;
	protected memory_limit_kb: number;
	protected max_ticks: number;
	protected task_default_timeout: number;

	constructor (
		createIsolate: CreateIsolateFunction,
		task_default_timeout: number = 10_000,
		max_stack_kb: number = 256,
		memory_limit_kb: number = 8192,
		max_ticks: number = 5_000,
		beforeEach: string = "",
		afterEach: string = ""
	) {
		this.createIsolate = createIsolate;
		this.task_default_timeout = task_default_timeout;
		this.max_stack_kb = max_stack_kb;
		this.memory_limit_kb = memory_limit_kb;
		this.max_ticks = max_ticks;
		this.beforeEach = beforeEach;
		this.afterEach = afterEach;

		this.state = new State();
	}

	async execute (code: string, args: Record<string, any>, timeout?: number, metadata?: any): Promise<void> {
		const task: Record<string, any> = {
			code: wrapAsync(this.beforeEach, this.afterEach, code),
			args: args,
			timeout: timeout ?? this.task_default_timeout,
			metadata
		};

		const pr = new Promise<any>((resolve, reject) => {
			task.promiseResolve = resolve;
			task.promiseReject = reject;
		});

		this.runTask(task as Task);

		return pr;
	}

	setShipListener (name: string, listener: ShipListener | null) {
		if (listener === null) {
			delete this.shipListeners[name];
		} else {
			this.shipListeners[name] = listener;
		}
	}

	async ship (method: string, payload: any, metadata?: any): Promise<any> {
		if (this.shipListeners[method] === undefined) throw new Error(`No listener for ship ${method}`);

		return await this.shipListeners[method](payload, metadata);
	}

	private runTask(task: Task) {
		this.state.applyPatch({ "__args": task.args });

		let isolate: LagoonIsolate;
		let isFinished = false;
		let timeoutId: ReturnType<typeof setTimeout> | undefined;

		const cleanup = () => {
			if (timeoutId !== undefined) {
				clearTimeout(timeoutId);
				timeoutId = undefined;
			}
			queueMicrotask(() => {
				isolate.free();
			});
		};

		const doneFunction = (diff: string) => {
			if (isFinished) return;
			isFinished = true;

			try {
				this.state.applyPatch(JSON.parse(diff) as Record<string, any>);
				task.promiseResolve();
			} catch (err: any) {
				const errMsg = String(err);
				task.promiseReject(errMsg);
			} finally {
				cleanup();
			}
		};

		const errFunction = (err: string) => {
			if (isFinished) return;
			isFinished = true;

			try {
				task.promiseReject(err);
			} finally {
				cleanup();
			}
		};

		const shipHandle = async (reqId: number, method: string, payload: string) => {
			try {
				const response = await this.ship(method, JSON.parse(payload), task.metadata);

				if (isFinished) return;

				queueMicrotask(() => {
					if (!isFinished) {
						isolate.resolve(reqId, JSON.stringify(response) ?? "null");
					}
				});
			} catch (err: any) {
				if (isFinished) return;

				queueMicrotask(() => {
					if (!isFinished) {
						isolate.reject(reqId, JSON.stringify(err.message ?? String(err)));
					}
				});
			}
		};

		isolate = this.createIsolate(
			this.max_stack_kb,
			this.memory_limit_kb,
			this.max_ticks,
			JSON.stringify(this.state.snapshot()),
			shipHandle,
			doneFunction,
			errFunction
		);

		if (task.timeout && task.timeout > 0) {
			timeoutId = setTimeout(() => {
				errFunction("TIMED_OUT");
			}, task.timeout);
		}

		try {
			isolate.eval(task.code);
		} catch (err: any) {
			errFunction(err?.message ?? String(err));
		}
	}
}