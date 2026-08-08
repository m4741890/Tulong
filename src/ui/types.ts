export type Grant = {
  id: string;
  funderPublicKey: string;
  title: string;
  purpose: string;
  recipientLabel: string;
  recipientPublicKey: string;
  asset: 'XLM' | 'USDC';
  amount: string;
  status: 'pending' | 'disbursed';
  txHash: string | null;
  network: string;
  createdAt: string;
  disbursedAt: string | null;
};

export type Stats = {
  uniqueWallets: number;
  logins: number;
  grantsCreated: number;
  grantsDisbursed: number;
  recipientsReached: number;
  disbursedXlm: string;
  disbursedUsdc: string;
};

export type FunderSnapshot = {
  exists: boolean;
  xlm: string;
  usdc: string | null;
  hasUsdcTrustline: boolean;
};

export type PoolState = {
  contractId: string;
  admin: string;
  balance: string;
  totalDisbursed: string;
  count: number;
};
