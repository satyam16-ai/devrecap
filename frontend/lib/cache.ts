// Small in-memory LRU cache with a TTL, plus de-duplication of concurrent
// loads for the same key. Lives for the lifetime of the Node process, which
// is exactly what a single VPS container needs.
export class TTLCache<V> {
    private map = new Map<string, { value: V; expires: number }>();
    private inflight = new Map<string, Promise<V>>();

    constructor(private max: number, private ttlMs: number) {}

    get(key: string): V | undefined {
        const hit = this.map.get(key);
        if (!hit) return undefined;
        if (hit.expires < Date.now()) {
            this.map.delete(key);
            return undefined;
        }
        // Refresh recency
        this.map.delete(key);
        this.map.set(key, hit);
        return hit.value;
    }

    set(key: string, value: V, ttlMs = this.ttlMs): void {
        this.map.delete(key);
        this.map.set(key, { value, expires: Date.now() + ttlMs });
        while (this.map.size > this.max) {
            const oldest = this.map.keys().next().value;
            if (oldest === undefined) break;
            this.map.delete(oldest);
        }
    }

    // Returns the cached value, or runs `load` once even if many callers ask at the same time
    async getOrLoad(key: string, load: () => Promise<V>): Promise<V> {
        const cached = this.get(key);
        if (cached !== undefined) return cached;

        const pending = this.inflight.get(key);
        if (pending) return pending;

        const promise = load()
            .then((value) => {
                this.set(key, value);
                return value;
            })
            .finally(() => this.inflight.delete(key));
        this.inflight.set(key, promise);
        return promise;
    }
}
