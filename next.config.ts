import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['@stellar/stellar-sdk', 'pg'],
};

export default nextConfig;
