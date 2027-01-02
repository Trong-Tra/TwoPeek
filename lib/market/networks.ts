// The networks /app can read: devnet, where TwoPeek's program and test pools
// live, and mainnet, for real assets in real Orca pools. Both are read-only.

export type Network = "devnet" | "mainnet";
export const NETWORKS: readonly Network[] = ["devnet", "mainnet"];
export const DEFAULT_NETWORK: Network = "devnet";

/**
 * Where the browser sends its reads. Devnet: Solana's public endpoint.
 * Mainnet: our own /api/rpc, which forwards to FluxRPC with the key kept on
 * the server (PublicNode when none is set). Either can be swapped with
 * NEXT_PUBLIC_RPC_DEVNET / _MAINNET.
 */
export const PUBLIC_RPC: Record<Network, string> = {
  devnet: "https://api.devnet.solana.com",
  mainnet: "/api/rpc?net=mainnet",
};

export const isNetwork = (x: unknown): x is Network => x === "devnet" || x === "mainnet";

/** The network to open with: `?net=` first, then the last one chosen here, then devnet. */
export function pickNetwork(query: string | null, saved: string | null): Network {
  if (isNetwork(query)) return query;
  if (isNetwork(saved)) return saved;
  return DEFAULT_NETWORK;
}
