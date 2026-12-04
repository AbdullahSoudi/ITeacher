// Last request wins, including when a component unmounts.
export function createLatestRequest() {
    let generation = 0;
    return {
        begin() {
            const id = ++generation;
            return () => id === generation;
        },
        invalidate() { ++generation; },
    };
}
