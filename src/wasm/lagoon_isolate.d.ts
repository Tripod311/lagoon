/* tslint:disable */
/* eslint-disable */

export class Lagoon {
    free(): void;
    [Symbol.dispose](): void;
    eval(code: string): void;
    constructor(max_stack_kb: number, memory_limit_kb: number, max_ticks: number, kv_snapshot: string, host_ship: Function, host_on_done: Function, host_on_err: Function);
    reject(req_id: number, error_msg: string): void;
    resolve(req_id: number, result_json: string): void;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __rquickjs_host_now_us: () => number;
    readonly __wbg_lagoon_free: (a: number, b: number) => void;
    readonly lagoon_eval: (a: number, b: number, c: number) => [number, number];
    readonly lagoon_new: (a: number, b: number, c: number, d: number, e: number, f: any, g: any, h: any) => [number, number, number];
    readonly lagoon_reject: (a: number, b: number, c: number, d: number) => [number, number];
    readonly lagoon_resolve: (a: number, b: number, c: number, d: number) => [number, number];
    readonly __wbindgen_exn_store_command_export: (a: number) => void;
    readonly __externref_table_alloc_command_export: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_free_command_export: (a: number, b: number, c: number) => void;
    readonly __wbindgen_malloc_command_export: (a: number, b: number) => number;
    readonly __wbindgen_realloc_command_export: (a: number, b: number, c: number, d: number) => number;
    readonly __externref_table_dealloc_command_export: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
