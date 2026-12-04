import { useEffect, useRef } from 'react';
import { createLatestRequest } from '../utils/latestRequest.js';

export function useLatestRequest() {
    const tracker = useRef(null);
    if (tracker.current === null) tracker.current = createLatestRequest();
    useEffect(() => () => tracker.current.invalidate(), []);
    return tracker.current.begin;
}
