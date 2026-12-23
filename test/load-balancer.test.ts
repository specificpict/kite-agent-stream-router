import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DynamicLoadBalancer } from "../src/load-balancer";

/**
 * Verifies that DynamicLoadBalancer ranks providers using the configured
 * latency and success-rate weights.
 *
 * The test feeds five samples per provider into a window of size 5, then
 * asserts that the faster, fully reliable provider receives the higher
 * composite score and is selected as the best provider.
 */
describe("DynamicLoadBalancer Suite", () => {
  it("prioritizes provider with higher success rate and lower latency", () => {
    const balancer = new DynamicLoadBalancer({
      latencyWeight: 0.5,
      successRateWeight: 0.5,
      windowSize: 5
    });

    const fastReliable = "0xfast11111111111111111111111111111111111";
    const slowUnreliable = "0xslow22222222222222222222222222222222222";

    // Feed feedbacks into the rolling window: fastReliable is always fast and
    // successful, while slowUnreliable is slower with a 60% success rate.
    // Five samples fill the configured window exactly.
    for (let i = 0; i < 5; i++) {
      balancer.recordFeedback({
        provider: fastReliable,
        latencyMs: 50,
        success: true,
        timestamp: Date.now()
      });

      balancer.recordFeedback({
        provider: slowUnreliable,
        latencyMs: 500,
        success: i % 2 === 0, // 60% success
        timestamp: Date.now()
      });
    }

    const scoreFast = balancer.getScore(fastReliable);
    const scoreSlow = balancer.getScore(slowUnreliable);

    // Higher success rate and lower latency should yield a better composite score.
    assert.ok(scoreFast.compositeScore > 0, "expected reliable provider to have a positive score");
    assert.ok(scoreFast.compositeScore > scoreSlow.compositeScore);
    assert.equal(balancer.selectBestProvider([fastReliable, slowUnreliable]), fastReliable);
  });
});
