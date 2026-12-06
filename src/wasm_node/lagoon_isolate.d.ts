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
