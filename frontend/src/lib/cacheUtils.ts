interface CacheEntry<T> {
    data: T;
    timestamp: number;
    version: string;
}

class OverviewCache {
    private static readonly CACHE_KEY = 'cinestream_admin_overview';
    private static readonly CACHE_VERSION = '1.0';
    private static readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

    static set(data: any): void {
        try {
            const cacheEntry: CacheEntry<any> = {
                data,
                timestamp: Date.now(),
                version: this.CACHE_VERSION,
            };
            localStorage.setItem(this.CACHE_KEY, JSON.stringify(cacheEntry));
        } catch (error) {
            console.warn('Failed to cache overview data:', error);
        }
    }

    static get(): { data: any | null, isExpired: boolean } {
        try {
            const cached = localStorage.getItem(this.CACHE_KEY);
            if (!cached) return { data: null, isExpired: false };

            const cacheEntry: CacheEntry<any> = JSON.parse(cached);

            // Check version compatibility
            if (cacheEntry.version !== this.CACHE_VERSION) {
                this.clear();
                return { data: null, isExpired: false };
            }

            const isExpired = Date.now() - cacheEntry.timestamp > this.CACHE_DURATION;
            return { data: cacheEntry.data, isExpired };
        } catch (error) {
            console.warn('Failed to retrieve cached overview data:', error);
            this.clear();
            return { data: null, isExpired: false };
        }
    }

    static clear(): void {
        try {
            localStorage.removeItem(this.CACHE_KEY);
        } catch (error) {
            console.warn('Failed to clear overview cache:', error);
        }
    }

    static isExpired(): boolean {
        try {
            const cached = localStorage.getItem(this.CACHE_KEY);
            if (!cached) return true;

            const cacheEntry: CacheEntry<any> = JSON.parse(cached);
            return Date.now() - cacheEntry.timestamp > this.CACHE_DURATION;
        } catch {
            return true;
        }
    }

    static getSection(section: string): any | null {
        const { data } = this.get();
        if (!data) return null;
        return data.stats?.[section] || data.health?.[section] || null;
    }

    static setSection(section: string, sectionData: any): void {
        const { data } = this.get();
        const currentData = data || { stats: {}, health: {} };

        // Determine if this is a stats or health section
        const isHealthSection = ['auth', 'user', 'content', 'interactions', 'notifications'].includes(section) &&
            !currentData.stats[section];

        if (isHealthSection) {
            currentData.health = currentData.health || {};
            currentData.health[section] = sectionData;
        } else {
            currentData.stats = currentData.stats || {};
            currentData.stats[section] = sectionData;
        }

        this.set(currentData);
    }

    static getAllSections(): { stats: Record<string, any>, health: Record<string, any> } {
        const { data } = this.get();
        return data ? { stats: data.stats || {}, health: data.health || {} } : { stats: {}, health: {} };
    }
}

export { OverviewCache };