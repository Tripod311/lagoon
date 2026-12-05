import { describe, it, expect, beforeAll } from 'vitest';
import Lagoon from '../src/lagoon.ts';

describe('Isolate tests', () => {
	beforeAll(async () => {
		await Lagoon.initialize();
	});

	it('Sync function test', async () => {
		const isolate = new Lagoon();

		const script = `
			KV.set("diffValue", KV.get("__args").baseValue + 1);
		`;

		await isolate.execute(script, {
			baseValue: 1
		});

		expect(isolate.state.get("diffValue")).toEqual(2);
	});

	it('Async ship test', async () => {
		const pingListener = async (payload: any) => {
			return "pong";
		};

		const isolate = new Lagoon();
		isolate.setShipListener("ping", pingListener);

		const script = `
			const pingResponse = await Ship.send("ping", "ping");
			KV.set("pingResponse", pingResponse);
		`;

		await isolate.execute(script, {});

		expect(isolate.state.get("pingResponse")).toEqual("pong");
	});

	it('Complex objects and state diff isolation', async () => {
		const isolate = new Lagoon();
		// Предположим, начальное состояние можно задать до execute
		isolate.state.set("untouched", "initial");
		isolate.state.set("toUpdate", { count: 1 });

		const script = `
			const current = KV.get("toUpdate");
			KV.set("toUpdate", { count: current.count + 5, nested: [1, 2, 3] });
			KV.set("newKey", null);
		`;

		await isolate.execute(script, {});

		expect(isolate.state.get("untouched")).toEqual("initial");
		expect(isolate.state.get("toUpdate")).toEqual({ count: 6, nested: [1, 2, 3] });
		expect(isolate.state.get("newKey")).toBeNull();
	});

	it('Multiple sequential and parallel Ship calls', async () => {
		const isolate = new Lagoon();

		isolate.setShipListener("add", async (payload: { a: number; b: number }) => {
			return payload.a + payload.b;
		});

		isolate.setShipListener("double", async (val: number) => {
			return val * 2;
		});

		const script = `
			const [sum1, sum2] = await Promise.all([
				Ship.send("add", { a: 2, b: 3 }),
				Ship.send("add", { a: 10, b: 20 })
			]);
			const finalResult = await Ship.send("double", sum1 + sum2);
			KV.set("finalResult", finalResult);
		`;

		await isolate.execute(script, {});

		expect(isolate.state.get("finalResult")).toEqual(70);
	});

	it('Ship rejection handling inside script (try/catch)', async () => {
		const isolate = new Lagoon();

		isolate.setShipListener("failingMethod", async () => {
			throw new Error("Database connection failed");
		});

		const script = `
			try {
				await Ship.send("failingMethod", {});
				KV.set("status", "unexpected_success");
			} catch (err) {
				KV.set("status", "caught");
				KV.set("errorMessage", String(err));
			}
		`;

		await isolate.execute(script, {});

		expect(isolate.state.get("status")).toEqual("caught");
		expect(isolate.state.get("errorMessage")).toContain("Database connection failed");
	});

	it('Unhandled synchronous error rejects execute()', async () => {
		const isolate = new Lagoon();

		const script = `
			KV.set("beforeError", true);
			throw new Error("Sync boom");
		`;

		let caughtError: unknown;
		try {
			await isolate.execute(script, {});
		} catch (err) {
			caughtError = err;
		}

		expect(caughtError).toBeDefined();
	});

	it('Unhandled async error rejects execute()', async () => {
		const isolate = new Lagoon();

		isolate.setShipListener("step", async () => "ok");

		const script = `
			await Ship.send("step", null);
			const obj = null;
			obj.nonExistentMethod(); // TypeError
		`;

		let caughtError: unknown;
		try {
			await isolate.execute(script, {});
		} catch (err) {
			caughtError = err;
		}

		expect(caughtError).toBeDefined();
	});

	it('Syntax error in script rejects execute()', async () => {
		const isolate = new Lagoon();

		const brokenScript = `
			const a = { unclosed: [1, 2;
		`;

		await expect(isolate.execute(brokenScript, {})).rejects.toThrow();
	});

	it('Infinite loop protection via max_ticks', async () => {
		const isolate = new Lagoon(
			10_000,
			256,
			8192,
			2_000
		);

		const infiniteScript = `
			while (true) {}
		`;

		await expect(isolate.execute(infiniteScript, {})).rejects.toThrow(/interrupted/i);
	});

	it('Memory limit protection', async () => {
		const isolate = new Lagoon(
			10_000,
			256,
			1024,
			10_000
		);

		const oomScript = `
			const arr = [];
			while (true) {
				arr.push(new Array(100000).fill("x"));
			}
		`;

		await expect(isolate.execute(oomScript, {})).rejects.toThrow();
	});

	it('Multiple isolates run independently without leaking globals', async () => {
		const isolate1 = new Lagoon();
		const isolate2 = new Lagoon();

		await isolate1.execute(`
			globalThis.leakedVar = "secret";
			KV.set("id", 1);
		`, {});

		await isolate2.execute(`
			KV.set("hasLeakedVar", typeof globalThis.leakedVar !== "undefined");
			KV.set("id", 2);
		`, {});

		expect(isolate1.state.get("id")).toEqual(1);
		expect(isolate2.state.get("id")).toEqual(2);
		expect(isolate2.state.get("hasLeakedVar")).toBe(false);
	});
});
