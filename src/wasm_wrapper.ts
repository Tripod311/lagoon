import init, { Lagoon } from './wasm/lagoon_isolate.js';

let initPromise: Promise<any> | null = null;

export function ensureIsolateInit() {
	if (!initPromise) {
		initPromise = (async () => {
			const wasmUrl = new URL('./wasm/lagoon_isolate_bg.wasm', import.meta.url);

			if (wasmUrl.protocol === 'file:') {
				const fsModule = 'node:fs/promises';
				const { readFile } = await import(/* @vite-ignore */ fsModule);
				const wasmBytes = await readFile(wasmUrl);
				return init({ module_or_path: wasmBytes });
			}

			return init({ module_or_path: wasmUrl });
		})();
	}
	return initPromise;
}

export { Lagoon as LagoonIsolate };