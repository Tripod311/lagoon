type FieldListener = (newOutput: any, oldOutput: any) => void;

interface StateEntry {
	value: any;
	listeners: FieldListener[];
}

export default class State {
	private value: Record<string, StateEntry>;

	constructor () {
		this.value = {};
	}

	set (key: string, value: any, skipTriggers: boolean = false) {
		if (this.value[key] === undefined) {
			this.value[key] = {
				value,
				listeners: []
			}
		} else {
			if (!skipTriggers) {
				let oldOutput = structuredClone(this.value[key].value);
				this.value[key].value = value;
				let newOutput = structuredClone(this.value[key].value);

				for (const listener of this.value[key].listeners) {
					listener(newOutput, oldOutput);
				}
			} else {
				this.value[key].value = value;
			}
		}
	}

	get (key: string): any {
		if (this.value[key] === undefined) return undefined;

		return this.value[key].value;
	}

	delete (key: string) {
		delete this.value[key];
	}

	addFieldListener (key: string, listener: FieldListener) {
		if (this.value[key] === undefined) this.set(key, null);

		this.value[key]!.listeners.push(listener);
	}

	removeFieldListener (key: string, listener: FieldListener) {
		if (this.value[key] === undefined) return;

		this.value[key]!.listeners = this.value[key]!.listeners.filter(l => l !== listener);
	}

	snapshot (): Record<string, any> {
		const result: Record<string, any> = {};

		for (const key in this.value) {
			result[key] = structuredClone(this.value[key].value);
		}

		return result;
	}

	applyPatch (diff: Record<string, any>) {
		for (const key in diff) {
			this.set(key, diff[key]);
		}
	}

	clear () {
		this.value = {};
	}
}