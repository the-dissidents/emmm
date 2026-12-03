console.info('MemorizedValue loading');

import { path } from "@tauri-apps/api";
import { Debug } from '@the_dissidents/tauri-debug';
import * as fs from "@tauri-apps/plugin-fs";
import * as z from "zod/v4-mini";

const configPath = 'memorized.json';
const memorizedData: Record<string, Memorized<unknown, unknown>> = {};
let initialized = false;
const onInitCallbacks: (() => void)[] = [];

async function ensureConfigDirectoryExists() {
    const configDir = await path.appConfigDir();
    if (!await fs.exists(configDir))
        await fs.mkdir(configDir, {recursive: true});
}

abstract class Store<Orig> {
    abstract subscribe(subscription: (value: Orig) => void): (() => void);
    abstract get(): Orig;
    abstract set(value: Orig): void;
    abstract markChanged(): void;
}

export abstract class Memorized<Serialized, Original = Serialized> extends Store<Original> {
    protected subscriptions = new Set<(value: Original) => void>();

    static $<T extends z.core.$ZodType>(key: string, ztype: T, initial: z.infer<T>) {
        if (key in memorizedData) {
            const otherType = memorizedData[key].type;
            Debug.assert(
                JSON.stringify(ztype._zod.def) === otherType,
                'type mismatch');
            return memorizedData[key] as SimpleMemorized<T>;
        }
        return new SimpleMemorized(key, ztype, initial);
    }

    static $dict<TKey extends z.core.$ZodType, T extends z.core.$ZodType>(
        key: string,
        zkey: TKey,
        zval: T,
        initial?: Map<z.infer<TKey>, z.infer<T>>
    ) {
        if (key in memorizedData) {
            const zout = z.array(z.tuple([z.nonoptional(zkey), z.nonoptional(zval)]));
            Debug.assert(
                JSON.stringify(zout._zod.def) === (memorizedData[key] as any).type,
                'type mismatch');
            return memorizedData[key] as DictMemorized<TKey, T>;
        }
        return new DictMemorized(key, zkey, zval, initial);
    }

    static isInitialized() {
        return initialized;
    }

    static async init() {
        Debug.assert(!initialized);
        Debug.trace('reading memorized data:', await path.appConfigDir(), configPath);
        try {
            if (!await fs.exists(configPath, {baseDir: fs.BaseDirectory.AppConfig})) {
                Debug.trace('no memorized data found');
                return;
            }
            const obj = JSON.parse(await fs.readTextFile(
                configPath, { baseDir: fs.BaseDirectory.AppConfig }));
            for (const [key, value] of Object.entries(obj)) {
                if (key in memorizedData) {
                    memorizedData[key].deserialize(value);
                } else {
                    Debug.warn('unrecognized pair in memorized data file', key, value);
                }
            }
        } catch (e) {
            Debug.warn('error reading memorized data:', e);
        } finally {
            initialized = true;
            onInitCallbacks.forEach((x) => x());
        }
    }

    static onInitialize(callback: () => void) {
        if (initialized) callback();
        else {
            onInitCallbacks.push(callback);
        }
    }

    static async save() {
        Debug.assert(initialized);
        await ensureConfigDirectoryExists();

        const data: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(memorizedData)) {
            data[key] = value.serialize();
        }
        await fs.writeTextFile(configPath,
            JSON.stringify(data), { baseDir: fs.BaseDirectory.AppConfig });
        Debug.info('saved memorized values');
    }

    protected constructor(
        protected key: string,
        protected value: Original,
    ) {
        super();
        (memorizedData[key] as Memorized<Serialized, Original>) = this;
    }

    /** should be the JSON stringify result of the `._zod.def` of your stored object's zod type */
    protected abstract get type(): string;
    protected abstract serialize(): Serialized;
    protected abstract deserialize(value: unknown): void;

    override subscribe(subscription: (value: Original) => void): (() => void) {
        this.subscriptions.add(subscription);
        subscription(this.get());
        return () => this.subscriptions.delete(subscription);
    }

    override get(): Original {
        return this.value;
    }

    override set(value: Original) {
        this.value = value;
        this.markChanged();
    }

    override markChanged() {
        this.subscriptions.forEach((x) => x(this.value));
    }
}

export class SimpleMemorized<T extends z.core.$ZodType> extends Memorized<z.input<T>, z.output<T>> {
    #typeid: string;

    constructor(
        key: string,
        protected ztype: T,
        value: z.output<T>
    ) {
        super(key, value);
        this.#typeid = JSON.stringify(ztype._zod.def);
    }

    protected override get type() {
        return this.#typeid;
    }

    protected override serialize(): z.input<T> {
        return z.encode(this.ztype, this.value);
    }

    protected override deserialize(value: unknown) {
        const result = z.safeParse(this.ztype, value);
        if (!result.success)
            Debug.warn('type mismatch in memorized data file',
                this.key, value, z.prettifyError(result.error));
        else
            this.set(result.data);
    }
}

export class DictMemorized<
    TKey extends z.core.$ZodType,
    T extends z.core.$ZodType
> extends Memorized<
    [z.infer<TKey>, z.infer<T>][],
    Map<z.infer<TKey>, z.infer<T>>
> {
    protected readonly zout;
    #typeid: string;

    constructor(
        key: string,
        protected zkey: TKey,
        protected zval: T,
        value: Map<z.infer<TKey>, z.infer<T>> = new Map()
    ) {
        super(key, value);
        this.zout = z.array(z.tuple([z.nonoptional(zkey), z.nonoptional(zval)]));
        this.#typeid = JSON.stringify(this.zout._zod.def);
    }

    getItem(k: z.infer<TKey>) {
        return this.value.get(k);
    }

    setItem(k: z.infer<TKey>, v: z.infer<T>) {
        this.value.set(k, v);
        this.markChanged();
    }

    deleteItem(k: z.infer<TKey>) {
        const ok = this.value.delete(k);
        if (ok) this.markChanged();
        return ok;
    }

    protected override get type() {
        return this.#typeid;
    }

    protected override serialize() {
        return [...this.value.entries()];
    }

    protected override deserialize(value: unknown) {
        if (typeof value !== 'object' || value === null) {
            Debug.warn('dict memorized: expected object, got', value);
            return;
        }
        const result = z.safeParse(this.zout, value);
        if (!result.success) Debug.warn('type mismatch in dict memorized data file',
            this.key, z.prettifyError(result.error));
        else
            this.set(new Map(result.data));
    }
}
