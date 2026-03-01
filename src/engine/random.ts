/**
 * Seedable pseudo-random number generator (Mulberry32).
 * Returns a function that generates a random float between 0 and 1.
 */
export function mulberry32(a: number): () => number {
    return function () {
        let t = (a += 0x6d2b79f5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Generates an integer seed based on the date string (YYYY-MM-DD).
 */
export function getDailySeed(dateStr?: string): number {
    // Fallback to local date string if not provided
    let date = dateStr;
    if (!date) {
        const d = new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        date = `${year}-${month}-${day}`;
    }

    let hash = 0;
    for (let i = 0; i < date.length; i++) {
        const char = date.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash = hash & hash; // Convert to 32bit integer
    }
    return hash;
}
