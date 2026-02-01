"use client";

import { http, createConfig, createStorage, noopStorage } from "wagmi";
import { injected, walletConnect } from "@wagmi/connectors";

const GENLAYER_CHAIN_ID = parseInt(
  process.env.NEXT_PUBLIC_GENLAYER_CHAIN_ID || "61999",
  10
);

export const genlayerChain = {
  id: GENLAYER_CHAIN_ID,
  name: process.env.NEXT_PUBLIC_GENLAYER_CHAIN_NAME || "GenLayer Studio",
  nativeCurrency: {
    name: process.env.NEXT_PUBLIC_GENLAYER_SYMBOL || "GEN",
    symbol: process.env.NEXT_PUBLIC_GENLAYER_SYMBOL || "GEN",
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: [process.env.NEXT_PUBLIC_GENLAYER_RPC_URL || "https://studio.genlayer.com/api"],
    },
  },
} as const;

export function getWalletConnectProjectId(): string {
  const id = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
  if (!id) return "";
  return id;
}

const storage = createStorage({
  storage: typeof window !== "undefined" ? window.localStorage : noopStorage,
});

export const wagmiConfig = createConfig({
  ssr: true,
  storage,
  chains: [genlayerChain],
  connectors: [
    // MetaMask (or any injected provider)
    injected({ shimDisconnect: true }),

    // WalletConnect v2
    walletConnect({
      projectId: getWalletConnectProjectId(),
      showQrModal: true,
      metadata: {
        name: process.env.NEXT_PUBLIC_GENLAYER_CHAIN_NAME || "GenLayer dApp",
        description: "GenLayer dApp",
        url: "https://studio.genlayer.com",
        icons: ["https://genlayer.com/favicon.ico"],
      },
    }),
  ],
  transports: {
    [genlayerChain.id]: http(
      process.env.NEXT_PUBLIC_GENLAYER_RPC_URL || "https://studio.genlayer.com/api"
    ),
  },
});
