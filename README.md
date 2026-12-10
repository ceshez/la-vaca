<div align="center">

<img src="docs/vaquita-paseo.gif" alt="La vaquita paseando en pixel art" width="100%" />

# 🐄 La Vaca

**Hacé una vaca con tus amigos sin confiarle la plata a nadie.**
Crowdfunding *todo o nada* en Stellar: el dinero queda en un contrato y solo puede ir a donde se acordó.

![Stellar Testnet](https://img.shields.io/badge/Stellar-Testnet-1f3bff?style=flat-square&logo=stellar)
![Soroban](https://img.shields.io/badge/Soroban-Rust-0a1a4a?style=flat-square&logo=rust)
[![Tests](https://github.com/ceshez/la-vaca/actions/workflows/tests.yml/badge.svg)](https://github.com/ceshez/la-vaca/actions/workflows/tests.yml)
![USDC](https://img.shields.io/badge/USDC-Circle-2775ca?style=flat-square)
![Pura Vida Bootcamp](https://img.shields.io/badge/Pura%20Vida%20Bootcamp-Campamento%2004-ffc83d?style=flat-square)

### [🐄 Probala en vivo → ceshez.github.io/la-vaca](https://ceshez.github.io/la-vaca/)

</div>

![Portada de La Vaca](docs/portada.jpg)

## 🤔 El problema

Toda vaca termina igual: alguien abre un grupo, todos le pasan plata por SINPE y desde ahí…

- 💸 **la plata queda en la cuenta personal del organizador**, mezclada con la suya;
- 🙈 **nadie más sabe cuánto hay** ni quién falta de pagar;
- 😬 **si el plan se cae**, devolverle a cada quien lo suyo depende de la buena voluntad de una persona.

**La Vaca** es para grupos de amigos, compañeros de clase o de trabajo y equipos que juntan para un paseo, un regalo o una cuota, y para **organizadores que no quieren ser responsables de la plata de otros**.

## ⛰️ Cómo funciona

Cada vaca es una **expedición** a la cumbre: tiene una **meta**, una **fecha límite** y **beneficiarios** con su porcentaje (ej. 70 % hotel, 30 % buseta). Eso se fija al crearla y **no se puede cambiar**.

```mermaid
flowchart LR
    A[🙋 Aportante] -- 1 · approve --> U[(USDC)]
    A -- 2 · aportar --> V{{🐄 Contrato La Vaca}}
    V -- transfer_from --> U
    V -- acuña 1:1 --> R[🎟️ Recibo VACA]
    V -->|⛰️ meta alcanzada| L[liberar]
    L -->|70 %| H[🏨 Hotel]
    L -->|30 %| B[🚐 Buseta]
    V -->|❌ no llegó o se canceló| D[reembolsar]
    D -->|lo suyo, exacto| A
```

### Por qué la plata se mueve así

| | Regla | Por qué |
|---|---|---|
| 🔐 | Se cobra con **`approve` + `transfer_from`** y además la firma del aportante | Autorizás un monto exacto y nadie puede usar tu `approve` para meterte en otra vaca |
| 🏦 | La plata queda **en el contrato**, nunca en la cuenta del organizador | Nadie puede gastarse lo que no es suyo, y el saldo es público |
| ⛰️ | Solo se libera **si se llegó a la meta** | Todo o nada: no sirve pagar la mitad del hotel |
| 🎯 | Se reparte **solo a los beneficiarios fijados**; el organizador no puede ser uno | El organizador coordina pero **nunca toca la plata** |
| ↩️ | Si vence sin meta, se cancela o el organizador desaparece 7 días, **cada quien recupera lo suyo** | La devolución no depende de nadie |
| 🎟️ | Cada aporte acuña **tokens VACA 1:1**, que solo el contrato acuña, no se transfieren y se queman al devolver | Un recibo on-chain que siempre dice quién puso la plata |

## 🎮 La app

La **vaquita** es la mascota: un sprite pixel art animado, dibujado a mano. Respira, parpadea, mueve la cola y, si le hacés clic, muge. Su ánimo cambia con el estado de la vaca:

<div align="center">
<img src="docs/vaquita-animos.gif" alt="Los ánimos de la vaquita" width="560" /><br/>
<sub><b>camina</b> mientras se junta · <b>feliz</b> al llegar a la cumbre · <b>fiesta</b> si se pasa la meta · <b>triste</b> si no se llegó</sub>
</div>

<br/>

| ⛰️ La montaña es la barra de progreso | 🔎 Transparencia |
|---|---|
| ![La vaquita en la cumbre, de fiesta](docs/expedicion.jpg) | ![Saldo real contra custodia y bitácora](docs/transparencia.jpg) |
| La vaquita sube escalón por escalón según lo recaudado. Si la meta se pasa, festeja con gorrito y fuegos artificiales. | Saldo real del contrato contra lo que declara (sello **✓ Cuadra**) y cada movimiento enlazado a Stellar Expert. |

Además:

- 👻 **Vaquita fantasma:** mientras escribís el monto, te muestra hasta dónde subiría la vaca con tu aporte.
- ⚡ **Montos rápidos** (5 / 10 / 25) y el botón **"Lo que falta"**.
- ⏳ **Cuenta regresiva en vivo** hasta la fecha límite.
- 🎉 **Confeti pixel y avisos de la vaquita** con el enlace a cada transacción.
- 🏕️ **Campamento base:** guía para dejar lista la wallet (Friendbot, trustline USDC, faucet de Circle).
- 👛 **Cualquier wallet de Stellar** con [Stellar Wallets Kit](https://stellarwalletskit.dev): Freighter (Varial), xBull, Lobstr, Albedo, Rabet, Hana…

<div align="center"><img src="docs/wallets.jpg" alt="Selector de wallets" width="560" /></div>

## ✅ Lo que pide el reto

| Mecánica | Dónde |
|---|---|
| ✅ `approve` + `transfer_from` | `aportar()` en [`contracts/vaca`](contracts/vaca/src/lib.rs) |
| ✅ Guardar fondos y pagarlos según reglas | custodia + `liberar()` |
| ✅ Repartir o devolver según una condición | `liberar()` reparte por %; `reembolsar()` devuelve |
| ✅ Token propio que solo el contrato acuña | [`contracts/vaca-token`](contracts/vaca-token/src/lib.rs), desplegado por La Vaca en su constructor |

### 🛡️ Alguien sin permiso intenta mover fondos… y falla

Cada ataque usa `mock_auths` con **solo la firma del atacante**, como pasaría en la red real ([tests](contracts/vaca/src/test.rs)):

| Ataque | Resultado |
|---|---|
| Un extraño intenta `liberar` la vaca | ❌ falta la firma del organizador; los fondos no se mueven |
| Un pirata usa el `approve` de Ana para hacerla aportar | ❌ falta la firma de Ana; su saldo queda intacto |
| Un pirata cobra el reembolso de otra persona | ❌ falla |
| Un pirata acuña o transfiere recibos VACA | ❌ solo el contrato acuña; los recibos no se transfieren |

Y en cada flujo se verifica que **`custodia()` == saldo real de USDC del contrato**. Total: **17 + 4 tests pasando**.

## 🔗 Desplegado en Testnet

| Contrato | Dirección |
|---|---|
| 🐄 La Vaca | [`CD2GOYICRCB4TUWGWR6DERSK6CISHLMIGACE3O4LVOSHBOQ7ETQ3FIHK`](https://stellar.expert/explorer/testnet/contract/CD2GOYICRCB4TUWGWR6DERSK6CISHLMIGACE3O4LVOSHBOQ7ETQ3FIHK) |
| 🎟️ Token VACA | [`CCC6UTD5CVH7Z3Q2CW3VHYN7GRVVXHDBKYZ2HJD7C2QVVYN36CX4RJIP`](https://stellar.expert/explorer/testnet/contract/CCC6UTD5CVH7Z3Q2CW3VHYN7GRVVXHDBKYZ2HJD7C2QVVYN36CX4RJIP) |
| 💵 USDC (Circle) | [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |

## 🚀 Correrlo

Necesitás [Rust](https://rustup.rs) (`rustup target add wasm32v1-none`), [Stellar CLI](https://developers.stellar.org/docs/tools/cli) ≥ 25, Node ≥ 22 y una wallet en **Testnet**.

```bash
# Contratos: compila el wasm y corre los tests
./scripts/test.sh

# Frontend (lee las direcciones de deployments/testnet.json, no necesita .env)
cd frontend && npm install && npm run dev     # http://localhost:5173

# Tu propia copia en testnet
./scripts/deploy.sh mi-cuenta
```

> **Windows:** si el linker da `LNK1104`, la ruta es muy larga. Usá una corta (`C:\dev\la-vaca`) o `CARGO_TARGET_DIR=C:\t\la-vaca`.

<details>
<summary><b>📁 Estructura del repo</b></summary>

```
contracts/vaca/        Contrato principal: crear, aportar, liberar, cancelar, reembolsar
contracts/vaca-token/  Token VACA (recibos): solo La Vaca acuña y quema
deployments/           Direcciones desplegadas en testnet
frontend/              Vite + React + TypeScript + stellar-sdk + Stellar Wallets Kit
frontend/src/vaquita/  Sprite de la vaquita, montaña, paisaje y cuenta regresiva
scripts/               deploy, tests, íconos y GIFs de la vaquita
docs/                  Capturas y GIFs del README
```

</details>

<details>
<summary><b>🚧 Límites conocidos</b></summary>

- Máximo 5 beneficiarios y 100 aportantes por vaca, para acotar el costo de `liberar`.
- Si un beneficiario quita su trustline a USDC, `liberar` falla; a los 7 días se abren los reembolsos y nadie pierde su plata.
- La bitácora lee eventos del RPC (unos 7 días); el historial completo está en Stellar Expert.

</details>

<div align="center">
<br/>
<sub>Hecho para el <b>Pura Vida Bootcamp</b> · ¡Muuu! 🐄</sub>
</div>
