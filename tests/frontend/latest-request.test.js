import test from 'node:test';
import assert from 'node:assert/strict';
import { createLatestRequest } from '../../resources/js/utils/latestRequest.js';

test('only latest request can commit state', () => {
    const tracker = createLatestRequest();
    const old = tracker.begin();
    const newest = tracker.begin();
    assert.equal(old(), false);
    assert.equal(newest(), true);
});

test('invalidating a request prevents completion after unmount', () => {
    const tracker = createLatestRequest();
    const request = tracker.begin();
    tracker.invalidate();
    assert.equal(request(), false);
});
