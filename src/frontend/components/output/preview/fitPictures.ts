const SMALLEST = 50
const GAP = 0.02

/** how large the pictures over the live controls can be: heights at full width, and the height left for them */
export function fitPictures(heights: number[], room: number): { scale: number; side: boolean } {
    const stacked = heights.reduce((total, height) => total + height, 0)
    const tallest = Math.max(0, ...heights)
    if (!tallest) return { scale: 1, side: false }

    const space = Math.max(SMALLEST, room)
    const over = Math.min(1, space / stacked)
    const beside = heights.length > 1 ? Math.min(1 / heights.length - GAP, space / tallest) : 0
    return beside > over ? { scale: beside, side: true } : { scale: over, side: false }
}
