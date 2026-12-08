import despliegue from "../../../deployments/testnet.json";

export const RED = {
  nombre: "Testnet",
  passphrase: "Test SDF Network ; September 2015",
  rpc: "https://soroban-testnet.stellar.org",
  horizon: "https://horizon-testnet.stellar.org",
  friendbot: "https://friendbot.stellar.org",
};

export const CONTRATOS = {
  vaca: despliegue.vaca,
  recibo: despliegue.recibo_vaca,
  usdc: despliegue.usdc,
  ledgerDespliegue: despliegue.deploy_ledger,
};

/** USDC de Circle en testnet. */
export const USDC = {
  codigo: "USDC",
  emisor: "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
  decimales: 7,
  faucet: "https://faucet.circle.com/",
};

const EXPERT = "https://stellar.expert/explorer/testnet";

export const expert = {
  tx: (hash: string) => `${EXPERT}/tx/${hash}`,
  contrato: (id: string) => `${EXPERT}/contract/${id}`,
  cuenta: (id: string) =>
    id.startsWith("C") ? `${EXPERT}/contract/${id}` : `${EXPERT}/account/${id}`,
};
