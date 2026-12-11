# Lagoon

**Lagoon** is a lightweight, secure sandboxing library for executing untrusted and potentially malicious JavaScript code in both server and client environments.

Originally designed for a game engine supporting user-generated scripts, Lagoon ensures that buggy or malicious code cannot crash your server or access sensitive client data. Under the hood, it runs isolated **WebAssembly (WASM)** instances powered by the **QuickJS** engine, enforcing strict memory, stack, execution tick, and timeout limits.

---

## Architecture & Communication

Each script execution runs in a disposable, isolated QuickJS instance. Communication between the host process and the sandbox is strictly controlled via two channels:

1. **KV State Store (`KV`)** — A synchronized key-value state shared between the host and the sandbox. Before execution, the isolate receives a snapshot of the current state. Upon successful completion, any changes made inside the sandbox are applied back to the host's `state`.
2. **Async RPC Bridge (`Ship`)** — A promise-based messaging mechanism allowing sandboxed scripts to asynchronously request data or trigger controlled actions in the host process.

---

## Installation

```bash
npm install @tripod311/lagoon
```

Lagoon provides dedicated entry points for browser and Node.js environments:

* **Browser / Bundlers:** `@tripod311/lagoon/browser`
* **Node.js:** `@tripod311/lagoon/node`

---

## Quick Start

### Browser

```ts
import { createLagoon } from "@tripod311/lagoon/browser";

async function runUnsafe() {
  const isolate = await createLagoon();

  const script = `
    const base = KV.get("__args").baseValue;
    KV.set("diffValue", base + 1);
  `;

  await isolate.execute(script, {
    baseValue: 1,
  });

  // Output: 2
  console.log(isolate.state.get("diffValue"));
}

runUnsafe();
```

### Node.js

```ts
import { createLagoon } from "@tripod311/lagoon/node";

async function runUnsafe() {
  // node function is synchronous
  const isolate = createLagoon();

  const script = `
    const base = KV.get("__args").baseValue;
    KV.set("diffValue", base + 1);
  `;

  await isolate.execute(script, {
    baseValue: 1,
  });

  // Output: 2
  console.log(isolate.state.get("diffValue"));
}

runUnsafe();
```

---

## API Reference

### `createLagoon(...)`

```ts
await createLagoon(
  task_default_timeout: number = 10_000,
  max_stack_kb: number = 256,
  memory_limit_kb: number = 8192,
  max_ticks: number = 5_000,
  beforeEach: string = "",
  afterEach: string = ""
): Promise<Lagoon>
```

Initializes the underlying QuickJS WASM module (if not already loaded) and creates a new sandbox manager with custom resource constraints. The default settings are tuned for lightweight logic and scripting tasks without heavy file parsing.

| **Parameter** | **Type** | **Default** | **Description** |
|---|---|---|---|
| `task_default_timeout` | `number` | `10_000` | Default execution timeout in milliseconds. Can be overridden per `execute()` call. |
| `max_stack_kb` | `number` | `256` | Maximum call stack size for the isolate in kilobytes. |
| `memory_limit_kb` | `number` | `8192` | Maximum heap memory limit for the isolate in kilobytes. |
| `max_ticks` | `number` | `5_000` | Maximum VM instruction ticks allowed before interrupting execution (prevents infinite loops). Scale proportionally to task complexity. |
| `beforeEach` | `string` | `""` | JS snippet injected and executed *before* every task. Useful for exposing custom helper APIs inside the sandbox. |
| `afterEach` | `string` | `""` | JS snippet injected and executed *after* every task. |

---

### `Lagoon`

The main orchestrator instance returned by `createLagoon()` that manages sandbox execution, resource limits, state synchronization, and RPC listeners.

#### `lagoon.execute(script, args, timeout?, metadata?)`

```ts
lagoon.execute(
  script: string,
  args: Record<string, any>,
  timeout?: number,
  metadata?: any
): Promise<void>
```

Executes a script inside a fresh QuickJS isolate.

* Resolves when the script completes successfully and state diffs are committed.
* Rejects if the script throws an error, exceeds memory/stack/tick limits, or hits the timeout (`TIMED_OUT`).
* `args` are automatically injected into the sandbox and accessible via `KV.get("__args")`.
* `metadata` is an optional host-side context value (e.g., a task ID, user session, or entity reference) attached to this specific execution. It is **not** exposed to the sandbox script, and is passed directly as the second argument to `Ship` listeners triggered during the run.
* Direct return values are not passed back; retrieve outputs via `lagoon.state` or stream them via `Ship`.

#### `lagoon.setShipListener(method, listener)`

```ts
lagoon.setShipListener(
  method: string,
  listener: (payload: any, metadata?: any) => Promise<any> | any
): void
```

Registers a host-side handler for async RPC requests sent from the sandbox via `Ship.send()`. Use this to expose controlled capabilities (e.g., database queries, network requests, game world actions) to untrusted scripts.

When multiple scripts run concurrently on the same `Lagoon` instance, use `metadata` to identify which execution initiated the RPC call.

**Host setup:**

```ts
lagoon.setShipListener("fetchUserData", async (payload, metadata) => {
  console.log(`Request from task ${metadata.taskId} for user ${payload.id}`);
  return { name: "Alice" };
});

// Run concurrent tasks with distinct execution metadata
await Promise.all([
  lagoon.execute(scriptA, { id: 1 }, undefined, { taskId: "task-1" }),
  lagoon.execute(scriptB, { id: 2 }, undefined, { taskId: "task-2" }),
]);
```

**Inside the sandbox:**

```js
const response = await Ship.send("fetchUserData", { id: 42 });
// Process response...
```

---

### `State` (`lagoon.state`)

Every `Lagoon` instance automatically initializes an observable key-value store accessible at `lagoon.state`. Inside the sandbox, scripts interact with it via `KV.get(key)` and `KV.set(key, value)`.

#### `state.get(key)`

```ts
lagoon.state.get(key: string): any
```

Returns the current value associated with `key`, or `undefined` if not found.

#### `state.set(key, value, skipTriggers?)`

```ts
lagoon.state.set(key: string, value: any, skipTriggers: boolean = false): void
```

Sets a value for `key`. If `skipTriggers` is `true`, registered field listeners for this key will not be invoked.

#### `state.delete(key)`

```ts
lagoon.state.delete(key: string): void
```

Removes `key` and its value from the state.

#### `state.addFieldListener(key, listener)`

```ts
lagoon.state.addFieldListener(
  key: string,
  listener: (newOutput: any, oldOutput: any) => void
): void
```

Subscribes to value changes on a specific `key` (provided the key exists in the state).

#### `state.removeFieldListener(key, listener)`

```ts
lagoon.state.removeFieldListener(
  key: string,
  listener: (newOutput: any, oldOutput: any) => void
): void
```

Unsubscribes a previously registered listener from `key`.

#### `state.applyPatch(diff)`

```ts
lagoon.state.applyPatch(diff: Record<string, any>): void
```

Applies a batch update of key-value pairs to the state.

#### `state.snapshot()`

```ts
lagoon.state.snapshot(): Record<string, any>
```

Returns a plain object snapshot of the current state.

---

## Best Practices & Caveats

* **Avoid storing large payloads in `KV`:** `KV` is designed for lightweight state and configuration flags, not bulk data transfer. When passing large datasets into or out of the sandbox, use `Ship` and stream data in batches.
* **Isolate host context with `metadata`:** Never pass sensitive host identifiers (like internal task IDs or auth tokens) through `args` if the untrusted script does not need them. Pass them via the `metadata` parameter in `lagoon.execute()` instead so they remain on the host side and are safely routed to your `Ship` listeners.
* **Concurrent state mutations:** Because each isolate operates on a point-in-time snapshot and merges its diff upon completion, running multiple concurrent tasks while mutating the same keys from the host process can lead to race conditions (last-write-wins behavior). Synchronization and conflict resolution for concurrent tasks are left to the host application.

---

## License

MIT
