export class StreamBandwidthThrottle {
  private capacity: number;
  private availableTokens: number;
  private refillRatePerSec: number;
  private lastRefill: number;

  constructor(capacity = 1048576, refillRatePerSec = 262144) {
    this.capacity = capacity;
    this.availableTokens = capacity;
    this.refillRatePerSec = refillRatePerSec;
    this.lastRefill = Date.now();
  }

  public allowBytes(bytes: number): boolean {
    // Edge case: non-positive or non-finite requests must not consume or inflate tokens.
    if (!Number.isFinite(bytes) || bytes <= 0) {
      return false;
    }

    const now = Date.now();
    const elapsedSeconds = (now - this.lastRefill) / 1000;
    this.availableTokens = Math.min(this.capacity, this.availableTokens + elapsedSeconds * this.refillRatePerSec);
    this.lastRefill = now;

    if (this.availableTokens >= bytes) {
      this.availableTokens -= bytes;
      return true;
    }
    return false;
  }
}
