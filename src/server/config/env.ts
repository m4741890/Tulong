import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  NEXT_PUBLIC_APP_NAME: z.string().default('Tulong'),
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3001'),

  DRIZZLE_DATABASE_URL: z.string().url(),

  STELLAR_NETWORK: z.enum(['testnet', 'public', 'futurenet']).default('testnet'),
  STELLAR_HORIZON_URL: z.string().url().default('https://horizon-testnet.stellar.org'),
  STELLAR_NETWORK_PASSPHRASE: z.string().default('Test SDF Network ; September 2015'),
  SOROBAN_RPC_URL: z.string().url().default('https://soroban-testnet.stellar.org'),

  // Tulong grant-pool Soroban contract (deposit + disburse on-chain).
  SOROBAN_GRANT_POOL_CONTRACT_ID: z
    .string()
    .default('CD3L2PE7QLI6VYCYTJUIL7Q33VSE75JXTST5OVSTT2RKWFHQPAJ2EO7P'),
  GRANT_POOL_ADMIN_PUBLIC_KEY: z
    .string()
    .default('GBL5RJKF4QNJ4ZPLJZ7PS7K5A4J44VEZJRV2CRTFFDRVSY2N76AIIE47'),
  // Native XLM Stellar Asset Contract (SAC) — the pool token. No trustline needed.
  NATIVE_SAC_ID_TESTNET: z
    .string()
    .default('CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC'),
  NATIVE_SAC_ID_PUBLIC: z
    .string()
    .default('CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA'),

  NEXT_PUBLIC_GRANT_POOL_CONTRACT_ID: z
    .string()
    .default('CD3L2PE7QLI6VYCYTJUIL7Q33VSE75JXTST5OVSTT2RKWFHQPAJ2EO7P'),
  NEXT_PUBLIC_GRANT_POOL_ADMIN: z
    .string()
    .default('GBL5RJKF4QNJ4ZPLJZ7PS7K5A4J44VEZJRV2CRTFFDRVSY2N76AIIE47'),

  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 chars'),
  SESSION_COOKIE_NAME: z.string().default('tulong_session'),
  SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
  NONCE_TTL_SECONDS: z.coerce.number().int().positive().default(300),

  DEMO_MODE: z.coerce.boolean().default(false),
  STATS_EXCLUDE_KEYS: z.string().optional(),

  USDC_ASSET_CODE: z.string().default('USDC'),
  USDC_ASSET_ISSUER_TESTNET: z
    .string()
    .default('GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'),
  USDC_ASSET_ISSUER_PUBLIC: z
    .string()
    .default('GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN'),

  NEXT_PUBLIC_SUPPORTED_LOCALES: z.string().default('en,ms'),
  NEXT_PUBLIC_DEFAULT_LOCALE: z.string().default('en'),
  NEXT_PUBLIC_LOCALE_PREFIX: z.enum(['always', 'as-needed', 'never']).default('as-needed'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment variables');
}

export const env = parsed.data;
export type Env = typeof env;

export const USDC_ASSET_ISSUER_VALUE: string =
  env.STELLAR_NETWORK === 'public' ? env.USDC_ASSET_ISSUER_PUBLIC : env.USDC_ASSET_ISSUER_TESTNET;

export const NATIVE_SAC_ID_VALUE: string =
  env.STELLAR_NETWORK === 'public' ? env.NATIVE_SAC_ID_PUBLIC : env.NATIVE_SAC_ID_TESTNET;
