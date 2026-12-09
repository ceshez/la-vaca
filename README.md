# 🐄 La Vaca

**Crowdfunding "todo o nada" entre amigos, en Stellar.**
Juntá plata para el paseo, el regalo o la cuota del equipo sin tener que confiarle el dinero a nadie.

> Proyecto para el **Pura Vida Bootcamp · Campamento 04: Tokens y entrada y salida de dinero**.
> Contrato desplegado en **Stellar Testnet** y usa **USDC de Testnet** (Circle).

| | Dirección | Stellar Expert |
|---|---|---|
| Contrato **La Vaca** | `CD2GOYICRCB4TUWGWR6DERSK6CISHLMIGACE3O4LVOSHBOQ7ETQ3FIHK` | [ver ↗](https://stellar.expert/explorer/testnet/contract/CD2GOYICRCB4TUWGWR6DERSK6CISHLMIGACE3O4LVOSHBOQ7ETQ3FIHK) |
| Token **VACA** (recibos) | `CCC6UTD5CVH7Z3Q2CW3VHYN7GRVVXHDBKYZ2HJD7C2QVVYN36CX4RJIP` | [ver ↗](https://stellar.expert/explorer/testnet/contract/CCC6UTD5CVH7Z3Q2CW3VHYN7GRVVXHDBKYZ2HJD7C2QVVYN36CX4RJIP) |
| USDC (Circle, testnet) | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` | [ver ↗](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA) |

![Portada de La Vaca: paisaje pixel con la vaquita paseando](docs/portada.jpg)

---

## El problema

Toda "vaca" termina igual: alguien abre un grupo de WhatsApp, todos le pasan plata por SINPE y desde ahí:

- **Nadie sabe cuánto hay** ni quién falta de pagar, salvo el que recibe.
- **La plata queda en la cuenta personal del organizador**, mezclada con la suya. Si se la gasta, se le olvida o desaparece, no hay nada que hacer.
- **Si el plan se cae** (no se llegó a juntar lo del hotel, se canceló el paseo), devolverle a cada quien lo suyo depende de la buena voluntad y la memoria de una persona.

El problema no es la tecnología de pago, es la **confianza**: hoy una vaca funciona solo si confiás ciegamente en quien la organiza.

## Para quién es

- **Grupos de amigos** que juntan para un paseo (hotel, buseta, entradas).
- **Compañeros de trabajo o de clase** que hacen un regalo de cumpleaños o despedida.
- **Equipos y comunidades** (la mejenga, el grupo scout, la ASADA) que juntan para una cuota o una compra común.
- Y en general, **organizadores que no quieren ser responsables de la plata de otros**: con La Vaca el organizador nunca la toca.

## Cómo funciona

Cada vaca es una **expedición**: tiene una **meta** (la cumbre), una **fecha límite** y una lista de **beneficiarios** con su porcentaje (por ejemplo 70 % hotel, 30 % buseta). Todo eso se fija al crearla y **no se puede cambiar**.

```mermaid
flowchart LR
    A[Aportante] -- 1 · approve --> U[(USDC)]
    A -- 2 · aportar --> V{{Contrato La Vaca}}
    V -- transfer_from --> U
    V -- mint 1:1 --> R[Token VACA<br/>recibo]
    V -->|meta alcanzada<br/>+ firma organizador| L[liberar]
    L -->|70 %| H[Hotel]
    L -->|30 %| B[Buseta]
    V -->|no llegó · cancelada · abandonada| D[reembolsar]
    D -->|lo suyo, exacto| A
    D -->|quema| R
```

## Por qué el dinero se mueve así

| Regla | Por qué |
|---|---|
| **Se cobra con `approve` + `transfer_from`** y el contrato exige además la firma del aportante. | El aportante autoriza un monto exacto y el contrato solo puede cobrar eso. Exigir la firma evita que alguien use el `approve` de otra persona para meter su plata en una vaca que no eligió (hay un test para eso). |
| **La plata queda en el contrato**, no en la cuenta del organizador. | Es el punto central: nadie puede gastarse lo que no es suyo. El saldo es público y verificable. |
| **Solo el organizador puede liberar, y solo si se llegó a la meta.** | Es "todo o nada": si no se junta lo suficiente para el plan, no tiene sentido pagar la mitad del hotel. |
| **Al liberar, el dinero se reparte entre los beneficiarios fijados al crear. El organizador no puede ser beneficiario.** | El organizador coordina pero **nunca toca la plata**. Aunque quisiera, no puede desviarla: los destinos y porcentajes están grabados en el contrato. El último beneficiario recibe el resto del redondeo para que no queden centavos atrapados. |
| **Si vence sin llegar a la meta, o el organizador cancela, cada aportante recupera exactamente lo que puso.** | La devolución no depende de nadie: cada quien la pide y el contrato le paga lo suyo. |
| **Si se llegó a la meta pero el organizador no libera dentro de 7 días después de la fecha límite, se abren los reembolsos.** | Evita que la plata quede atrapada si el organizador desaparece. |
| **Cada aporte acuña tokens VACA 1:1, que solo el contrato puede acuñar. Se queman al reembolsar y no se pueden transferir.** | Son un comprobante on-chain de cuánto pusiste. No se pueden vender ni regalar para que el recibo siempre refleje quién puso la plata. |

### Las 4 mecánicas del reto

| Mecánica | Dónde |
|---|---|
| ✅ Cobrar con `approve` + `transfer_from` | `aportar()` en [`contracts/vaca/src/lib.rs`](contracts/vaca/src/lib.rs) |
| ✅ Guardar fondos en el contrato y pagarlos según reglas | custodia + `liberar()` |
| ✅ Repartir o devolver según una condición | `liberar()` reparte por porcentaje; `reembolsar()` devuelve si no se llegó, se canceló o se abandonó |
| ✅ Token propio que solo tu contrato puede acuñar | [`contracts/vaca-token`](contracts/vaca-token/src/lib.rs): el contrato La Vaca **lo despliega en su propio constructor** y queda como admin inmutable |

## Seguridad: tests en los que alguien sin permiso intenta mover fondos y falla

En [`contracts/vaca/src/test.rs`](contracts/vaca/src/test.rs) y [`contracts/vaca-token/src/test.rs`](contracts/vaca-token/src/test.rs). En vez de `mock_all_auths`, cada ataque usa `mock_auths` con **solo la firma del atacante**, que es lo que pasaría en la red real:

| Test | Ataque | Resultado |
|---|---|---|
| `un_extrano_no_puede_liberar_los_fondos` | Un extraño firma `liberar` para vaciar la vaca | ❌ falla, el contrato exige la firma del organizador. Los fondos no se mueven. |
| `nadie_puede_usar_el_approve_de_otra_persona` | Ana hizo `approve`; un pirata llama `aportar(ana)` para usar esa autorización | ❌ falla, falta la firma de Ana. Su saldo queda intacto. |
| `nadie_puede_cobrar_el_reembolso_de_otra_persona` | Un pirata pide el reembolso de Ana | ❌ falla, y si lo pide para sí mismo no tiene aporte |
| `un_extrano_no_puede_cancelar` | Un extraño cancela para forzar reembolsos | ❌ falla |
| `nadie_mas_que_el_contrato_puede_acunar_recibos` | Un pirata intenta acuñar VACA | ❌ falla, el admin del token es el contrato |
| `los_recibos_no_se_transfieren` | Transferir o aprobar recibos | ❌ falla con `NoTransferible` |
| `el_organizador_no_libera_sin_llegar_a_la_meta`, `no_se_libera_dos_veces_ni_se_reembolsa_despues`, `doble_reembolso_falla`, `sin_approve_no_hay_cobro`, `no_se_aporta_despues_de_la_fecha_limite` | Mover plata fuera de las reglas | ❌ fallan |

Además, cada test de flujo verifica la invariante **`custodia() == saldo real de USDC del contrato`**.

```text
test result: ok. 17 passed   (vaca)
test result: ok. 4 passed    (vaca-token)
```

## Página de transparencia

`/#/transparencia` en el frontend muestra:

- El **saldo real de USDC** del contrato (`balance()` del contrato USDC) frente a la **custodia declarada** por La Vaca, con un sello **✓ Cuadra**.
- Los **recibos VACA** en circulación y los totales aportados, repartidos y devueltos.
- La **bitácora de movimientos** (vacas creadas, aportes, pagos a beneficiarios, liberaciones, cancelaciones y reembolsos), leída de los eventos del contrato, con **cada transacción enlazada a Stellar Expert**.

## La experiencia: una vaquita que sube la montaña

La interfaz tiene identidad propia en pixel art, pensada para que mover plata en grupo se sienta claro y amigable:

![Detalle de una expedición: la vaquita sube la montaña según lo recaudado](docs/expedicion.jpg)

- **La vaquita** es la mascota: un sprite pixel art animado hecho a mano ([`frontend/src/vaquita`](frontend/src/vaquita)). Respira, parpadea, mueve la cola y la campana, y si le hacés clic, muge. Su ánimo depende del estado de la vaca: **camina** mientras está abierta, **salta con corazones** al llegar a la cumbre y **llora** si se canceló o no llegó.
- **La montaña es la barra de progreso.** La meta es la cumbre de 3 400 m y la vaquita sube por el sendero según lo recaudado. Sube escalón por escalón y las banderas de los campamentos (25/50/75 %) se pintan y ondean al alcanzarlas.
- **La meta se puede sobrepasar.** El contrato no pone tope: si la gente sigue aportando, el porcentaje sigue creciendo (120 %, 150 %…) y la vaquita hace fiesta en la cumbre con gorrito y fuegos artificiales.
- **Vaquita fantasma:** mientras escribís cuánto aportar, una vaquita transparente te muestra a qué altura llegaría la vaca con tu aporte ("→ 2 900 m con tu aporte").
- **Montos rápidos** (5 / 10 / 25 USDC) y un botón **"Lo que falta"** que completa la meta de un toque.
- **El aporte en 2 pasos se ve en pantalla:** primero firmás el `approve` y después el contrato cobra con `transfer_from`.
- **Cuenta regresiva en vivo** hasta la fecha límite.
- **Confeti pixel y avisos con la vaquita** (feliz si salió bien, triste si falló) con el enlace a la transacción en Stellar Expert.
- **Campamento base:** una guía paso a paso para dejar la wallet lista (Friendbot, trustline USDC, faucet de Circle y el token VACA en tu wallet).
- **Cualquier wallet de Stellar:** con [Stellar Wallets Kit](https://stellarwalletskit.dev) se puede conectar Freighter (Varial), xBull, Lobstr, Albedo, Rabet, Hana y otras.

## Correrlo en tu compu

### Requisitos

- [Rust](https://rustup.rs) con el target `wasm32v1-none` (`rustup target add wasm32v1-none`)
- [Stellar CLI](https://developers.stellar.org/docs/tools/cli) ≥ 25
- Node.js ≥ 22
- Una wallet de Stellar en **Testnet** ([Freighter](https://www.freighter.app/), [xBull](https://xbull.app/), [Albedo](https://albedo.link/)…)

### Tests de los contratos

```bash
./scripts/test.sh
# equivale a:
stellar contract build --out-dir target/wasm   # el token VACA en wasm lo usan los tests
cargo test
```

> **Windows:** si el linker falla con `LNK1104` es porque la ruta del proyecto es muy larga. Mové el proyecto a una ruta corta (por ejemplo `C:\dev\la-vaca`) o definí `CARGO_TARGET_DIR=C:\t\la-vaca`.

### Frontend

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
```

El frontend lee las direcciones de [`deployments/testnet.json`](deployments/testnet.json), así que no necesita `.env`.

### Desplegar tu propia copia

```bash
./scripts/deploy.sh mi-cuenta      # crea y fondea la cuenta si no existe
```

El script compila, sube el wasm del token, despliega La Vaca (que despliega su token VACA en el constructor) y actualiza `deployments/testnet.json`.

### Probarlo de punta a punta

1. Abrí el frontend y conectá tu wallet (en Testnet).
2. Entrá a **Campamento base**: fondeá con Friendbot, activá USDC (trustline) y pedí USDC de prueba en el [faucet de Circle](https://faucet.circle.com/) (red Stellar).
3. **Creá una vaca** con uno o más beneficiarios (necesitan tener USDC activado; el formulario lo verifica).
4. **Aportá** desde otra cuenta: primero firmás el `approve` y después el `aportar` (`transfer_from`).
5. Al llegar a la meta, el organizador toca **Liberar y repartir**. Si no se llega, o se cancela, cada aportante toca **Recuperar mi plata**.
6. Revisá todo en **Transparencia** y seguí los enlaces a Stellar Expert.

## Estructura

```
contracts/
  vaca/          Contrato principal: crear, aportar, liberar, cancelar, reembolsar
  vaca-token/    Token VACA (recibos): solo su admin, el contrato La Vaca, acuña y quema
deployments/
  testnet.json   Direcciones desplegadas (las usa el frontend)
frontend/        Vite + React + TypeScript, @stellar/stellar-sdk y Stellar Wallets Kit
  src/vaquita/   Sprite pixel art, montaña de progreso, paisaje y cuenta regresiva
docs/            Capturas de pantalla
scripts/
  deploy.sh      Despliegue en testnet
  test.sh        Compila wasm y corre los tests
```

## Límites conocidos y próximos pasos

- Máximo **5 beneficiarios** y **100 aportantes** por vaca, para acotar el almacenamiento y el costo de `liberar`.
- Si un beneficiario elimina su trustline a USDC después de creada la vaca, `liberar` fallaría. En ese caso, a los 7 días de la fecha límite se abren los reembolsos y nadie pierde su plata.
- La bitácora lee eventos del RPC, que guarda unos 7 días. El historial completo siempre está en Stellar Expert.
- Ideas: vacas con monto fijo por persona, recordatorios a quien falta, y pagar a un comercio con SEP-24 o anclas para salir a colones.
