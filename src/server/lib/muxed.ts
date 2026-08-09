import { MuxedAccount, StrKey } from '@stellar/stellar-sdk';

export function createMuxedAccount(basePublicKey: string, id: bigint): string {
  const muxed = new MuxedAccount(
    {
      accountId: () => basePublicKey,
      sequenceNumber: () => '0',
      incrementSequenceNumber: () => {},
    } as never,
    id.toString(),
  );
  return muxed.accountId();
}

export function getMuxedId(index: number): bigint {
  return BigInt(1000 + index);
}
