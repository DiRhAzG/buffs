export function groupFontMatches(matches: {char: string; x: number; y: number}[], width: number): {text: string; x: number; y: number}[] {
    const positions = new Map<string, {chars: Set<string>; x: number; y: number}>();
    for (const match of matches) {
        const key = `${match.x},${match.y}`;
        if (!positions.has(key)) positions.set(key, {chars: new Set(), x: match.x, y: match.y});
        positions.get(key)!.chars.add(match.char);
    }
    const results: {text: string; x: number; y: number}[] = [];
    let previous: {x: number; y: number} | undefined;
    for (const point of [...positions.values()].sort((a,b) => a.y-b.y || a.x-b.x)) {
        const char = point.chars.size === 1 ? [...point.chars][0] : '?';
        if (previous && point.y === previous.y && point.x-previous.x <= width+2) {
            results[results.length-1].text += char;
        } else results.push({text:char, x:point.x, y:point.y});
        previous = point;
    }
    return results.filter(r => /[0-9?]/.test(r.text));
}
