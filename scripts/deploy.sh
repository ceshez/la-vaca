#!/usr/bin/env bash
# Despliega La Vaca en Stellar Testnet y escribe la configuración del frontend.
#
# Uso:  ./scripts/deploy.sh [alias-de-la-cuenta]
# Requiere: stellar CLI, rust con target wasm32v1-none.
set -euo pipefail

FUENTE="${1:-lavaca-admin}"
RED="testnet"
# USDC de Circle en testnet (emisor oficial de prueba).
USDC_ASSET="USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"

cd "$(dirname "$0")/.."

if ! stellar keys address "$FUENTE" >/dev/null 2>&1; then
  echo "→ Creando cuenta $FUENTE y fondeándola con Friendbot"
  stellar keys generate "$FUENTE" --network "$RED" --fund
fi

echo "→ Compilando contratos"
stellar contract build --out-dir target/wasm

echo "→ Subiendo el wasm del token VACA"
RECIBO_HASH=$(stellar contract upload --wasm target/wasm/vaca_token.wasm \
  --source "$FUENTE" --network "$RED")

USDC_ID=$(stellar contract id asset --asset "$USDC_ASSET" --network "$RED")

echo "→ Desplegando La Vaca (despliega su propio token VACA en el constructor)"
VACA_ID=$(stellar contract deploy --wasm target/wasm/vaca.wasm \
  --source "$FUENTE" --network "$RED" --alias la-vaca \
  -- --usdc "$USDC_ID" --recibo_wasm "$RECIBO_HASH")

RECIBO_ID=$(stellar contract invoke --id "$VACA_ID" --source "$FUENTE" \
  --network "$RED" --send=no -- recibo | tr -d '"')

LEDGER=$(curl -s -X POST https://soroban-testnet.stellar.org \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getLatestLedger"}' \
  | sed -E 's/.*"sequence":([0-9]+).*/\1/')

cat > frontend/.env <<ENV
VITE_VACA_ID=$VACA_ID
VITE_RECIBO_ID=$RECIBO_ID
VITE_USDC_ID=$USDC_ID
VITE_DEPLOY_LEDGER=$LEDGER
ENV

cat > deployments/testnet.json <<JSON
{
  "network": "testnet",
  "vaca": "$VACA_ID",
  "recibo_vaca": "$RECIBO_ID",
  "usdc": "$USDC_ID",
  "recibo_wasm_hash": "$RECIBO_HASH",
  "deploy_ledger": $LEDGER
}
JSON

echo
echo "✅ La Vaca:   https://stellar.expert/explorer/testnet/contract/$VACA_ID"
echo "✅ Token VACA: https://stellar.expert/explorer/testnet/contract/$RECIBO_ID"
