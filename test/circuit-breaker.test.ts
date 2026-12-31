import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RouteCircuitBreaker } from "../src/circuit-breaker";

describe("RouteCircuitBreaker Suite", () => {
  it("trips to OPEN state after exceeding failure threshold and recovers after timeout", () => {
    const breaker = new RouteCircuitBreaker({
      failureThreshold: 3,
      recoveryTimeoutMs: 1000,
      maxHalfOpenAttempts: 2
    });

    const route = "endpoint-model-alpha";
    const now = 100000;

    assert.equal(breaker.isAvailable(route, now), true);

    // 2 failures
    breaker.recordFailure(route, now + 10);
    breaker.recordFailure(route, now + 20);
    assert.equal(breaker.isAvailable(route, now + 20), true);

    // 3rd failure trips
    breaker.recordFailure(route, now + 30);
    assert.equal(breaker.isAvailable(route, now + 40), false);
    assert.equal(breaker.getCircuit(route).state, "OPEN");

    // Before recovery timeout
    assert.equal(breaker.isAvailable(route, now + 900), false);

    // After recovery timeout -> transitions to HALF_OPEN
    assert.equal(breaker.isAvailable(route, now + 1100), true);
    assert.equal(breaker.getCircuit(route).state, "HALF_OPEN");

    // Success resets to CLOSED
    breaker.recordSuccess(route);
    assert.equal(breaker.getCircuit(route).state, "CLOSED");
    assert.equal(breaker.getCircuit(route).consecutiveFailures, 0);
  });

  it("re-trips to OPEN when half-open attempts are exhausted", () => {
    const breaker = new RouteCircuitBreaker({
      failureThreshold: 2,
      recoveryTimeoutMs: 500,
      maxHalfOpenAttempts: 2
    });

    const route = "endpoint-model-beta";
    const now = 200000;

    // Trip the circuit
    breaker.recordFailure(route, now);
    breaker.recordFailure(route, now + 10);
    assert.equal(breaker.getCircuit(route).state, "OPEN");

    // Recovery timeout elapsed -> HALF_OPEN
    assert.equal(breaker.isAvailable(route, now + 600), true);
    assert.equal(breaker.getCircuit(route).state, "HALF_OPEN");

    // Exhaust half-open attempts with failures
    breaker.recordFailure(route, now + 610);
    breaker.recordFailure(route, now + 620);

    assert.equal(breaker.getCircuit(route).state, "OPEN");
    assert.equal(breaker.isAvailable(route, now + 630), false);
  });
});
