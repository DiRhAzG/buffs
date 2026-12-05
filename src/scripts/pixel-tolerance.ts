// Inclusive maximum channel spread across every sample, independent of sample order.
export function pixelsWithinTolerance(samples: ArrayLike<number>[], offset: number, tolerance = 0): boolean {
    for (let c = 0; c < 4; c++) {
        let low = 255, high = 0;
        for (const sample of samples) { low = Math.min(low, sample[offset+c]); high = Math.max(high, sample[offset+c]); }
        if (high-low > (c === 3 ? 0 : tolerance)) return false;
    }
    return true;
}
export function validTolerance(value: number): boolean { return Number.isInteger(value) && value >= 0 && value <= 255; }
