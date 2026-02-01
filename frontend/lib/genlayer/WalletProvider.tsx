"use client";

import React, {
  createContext,
  useContext,
  useMemo,
  useCallback,
  type ReactNode,
} from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain, useChainId } from "wagmi";
import type { Connector } from "wagmi";

import { genlayerChain, getWalletConnectProjectId } from "./wagmi";
import { getEthereumProvider } from "./client";
import { error, userRejected } from "../utils/toast";

export interface WalletState {
  address: string | null;
  chainId: string | null;
  isConnected: boolean;
  isLoading: boolean;
  isMetaMaskInstalled: boolean;
  isOnCorrectNetwork: boolean;
  // New (optional): which connector is active (injected / walletConnect)
  connectorName?: string | null;
}

interface WalletContextValue extends WalletState {
  connectWallet: (preferred?: "injected" | "walletconnect") => Promise<string>;
  disconnectWallet: () => void;
  switchWalletAccount: () => Promise<string>;
}

const WalletContext = createContext<WalletContextValue | undefined>(undefined);

function isInjectedInstalled(): boolean {
  if (typeof window === "undefined") return false;
  return !!getEthereumProvider();
}

async function ensureWindowEthereumFromConnector(connector: Connector) {
  // genlayer-js signs via window.ethereum (per their boilerplate comment).
  // For WalletConnect, we shim window.ethereum with the connector provider.
  try {
    if (typeof window === "undefined") return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const provider = await (connector as any).getProvider?.();
    if (provider && typeof provider.request === "function") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).ethereum = provider;
    }
  } catch {
    // Best-effort.
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const { address, isConnected, connector, status } = useAccount();
  const chainIdNum = useChainId();
  const { connectAsync, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();

  const chainIdHex = chainIdNum ? `0x${chainIdNum.toString(16)}` : null;
  const isOnCorrectNetwork = chainIdNum === genlayerChain.id;

  const state: WalletState = useMemo(
    () => ({
      address: address || null,
      chainId: chainIdHex,
      isConnected,
      isLoading: status === "reconnecting" || isPending,
      isMetaMaskInstalled: isInjectedInstalled(),
      isOnCorrectNetwork,
      connectorName: connector?.name || null,
    }),
    [address, chainIdHex, isConnected, status, isPending, isOnCorrectNetwork, connector]
  );

  const connectWallet = useCallback(
    async (preferred?: "injected" | "walletconnect") => {
      try {
        // Choose connector
        const injectedConn = connectors.find((c) => c.id === "injected");
        const wcConn = connectors.find((c) => c.id === "walletConnect");

        // If user explicitly requested WC, use it.
        // Otherwise, prefer injected when available.
        let chosen: Connector | undefined;

        if (preferred === "walletconnect") {
          chosen = wcConn;
        } else if (preferred === "injected") {
          chosen = injectedConn;
        } else {
          // auto
          chosen = injectedConn || wcConn;
        }

        if (chosen?.id === "walletConnect") {
          const pid = getWalletConnectProjectId();
          if (!pid) {
            throw new Error(
              "Missing NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID in /frontend/.env"
            );
          }
        }

        if (!chosen) {
          throw new Error("No wallet connector available");
        }

        const res = await connectAsync({ connector: chosen });
        await ensureWindowEthereumFromConnector(chosen);

        // Ensure correct chain
        if (genlayerChain?.id && res?.chainId !== genlayerChain.id) {
          await switchChainAsync({ chainId: genlayerChain.id });
        }

        const addr = res.accounts?.[0];
        if (!addr) throw new Error("No account selected");
        return addr;
      } catch (err: any) {
        // Normalize common user-reject errors
        const msg = err?.message || String(err);
        if (msg.toLowerCase().includes("rejected") || msg.includes("User rejected")) {
          userRejected("Connection cancelled");
        } else {
          error("Failed to connect wallet", { description: msg });
        }
        throw err;
      }
    },
    [connectAsync, connectors, switchChainAsync]
  );

  const disconnectWallet = useCallback(() => {
    disconnect();
  }, [disconnect]);

  const switchWalletAccount = useCallback(async () => {
    // WalletConnect doesn't have an account-picker in the same way.
    // For injected, the user can switch in MetaMask; wagmi will update via events.
    // We'll force a reconnect for injected to prompt account selection where supported.
    const injectedConn = connectors.find((c) => c.id === "injected");
    if (!injectedConn) {
      throw new Error("Injected wallet not available for account switching");
    }
    const res = await connectAsync({ connector: injectedConn });
    const addr = res.accounts?.[0];
    if (!addr) throw new Error("No account selected");
    return addr;
  }, [connectAsync, connectors]);

  const value: WalletContextValue = useMemo(
    () => ({
      ...state,
      connectWallet,
      disconnectWallet,
      switchWalletAccount,
    }),
    [state, connectWallet, disconnectWallet, switchWalletAccount]
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within a WalletProvider");
  return ctx;
}
