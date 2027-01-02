export interface FeeDistributionReport {
  totalAmount: bigint;
  shares: { recipient: string; amount: bigint; bps: number }[];
  dustRefund: bigint;
}

const BASIS_POINTS_DENOMINATOR = 10000n;

export class FeeSplitDistributor {
  public static distribute(totalAmount: bigint, splits: { recipient: string; bps: number }[]): FeeDistributionReport {
    let disbursed = 0n;
    const shares = splits.map((s) => {
      const amount = (totalAmount * BigInt(s.bps)) / BASIS_POINTS_DENOMINATOR;
      disbursed += amount;
      return {
        recipient: s.recipient,
        amount,
        bps: s.bps,
      };
    });

    const dustRefund = totalAmount > disbursed ? totalAmount - disbursed : 0n;

    return {
      totalAmount,
      shares,
      dustRefund,
    };
  }
}

// Edge-case self-check: uneven basis points must never lose wei.
function assertDustRefund(): void {
  const report = FeeSplitDistributor.distribute(1000n, [
    { recipient: 'agent-a', bps: 3333 },
    { recipient: 'agent-b', bps: 3333 },
    { recipient: 'agent-c', bps: 3334 },
  ]);

  const disbursed = report.shares.reduce((sum, s) => sum + s.amount, 0n);
  const total = disbursed + report.dustRefund;

  if (total !== report.totalAmount) {
    throw new Error(`Fee split mismatch: disbursed ${disbursed} + dust ${report.dustRefund} !== ${report.totalAmount}`);
  }
  if (report.dustRefund !== 1n) {
    throw new Error(`Expected 1 wei dust refund for 3333/3333/3334 split, got ${report.dustRefund}`);
  }

  const zero = FeeSplitDistributor.distribute(0n, [{ recipient: 'agent-a', bps: 10000 }]);
  if (zero.dustRefund !== 0n || zero.shares[0].amount !== 0n) {
    throw new Error('Zero-amount distribution must produce zero dust and zero shares');
  }
}

if (process.env.NODE_ENV !== 'production') {
  assertDustRefund();
}
