#![no_std]
//! # La Vaca — crowdfunding "todo o nada" entre amigos
//!
//! Un grupo junta USDC para algo concreto (un viaje, un regalo, la cuota del
//! equipo). Cada vaca tiene una **meta**, una **fecha límite** y una lista de
//! **beneficiarios** con su porcentaje, fijados al crearla.
//!
//! Reglas del dinero:
//!
//! 1. **Aportar**: el aportante hace `approve` al contrato y el contrato
//!    cobra con `transfer_from`. Recibe tokens VACA 1:1 como recibo.
//! 2. **Custodia**: la plata queda en el contrato, no en la cuenta de nadie.
//! 3. **Liberar**: solo el organizador, solo si se llegó a la meta, y el
//!    dinero va **únicamente** a los beneficiarios según sus porcentajes.
//!    El organizador no puede ser beneficiario.
//! 4. **Devolver**: si vence la fecha sin llegar a la meta, si el
//!    organizador cancela, o si el organizador no libera dentro de los 7 días
//!    siguientes a la fecha límite, cada quien recupera exactamente lo suyo.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    Address, BytesN, Env, String, Vec,
};

mod recibo {
    // Cliente del token VACA para que este contrato pueda acuñar y quemar.
    use soroban_sdk::{contractclient, Address, Env};

    #[allow(dead_code)]
    #[contractclient(name = "ReciboClient")]
    pub trait Recibo {
        fn mint(env: Env, to: Address, amount: i128);
        fn clawback(env: Env, from: Address, amount: i128);
        fn balance(env: Env, id: Address) -> i128;
    }
}
use recibo::ReciboClient;

const DIA_EN_LEDGERS: u32 = 17_280;
const TTL_UMBRAL: u32 = 30 * DIA_EN_LEDGERS;
const TTL_EXTENDER: u32 = 120 * DIA_EN_LEDGERS;

/// 100% expresado en puntos básicos.
pub const BPS_TOTAL: u32 = 10_000;
/// Máximo de beneficiarios por vaca.
pub const MAX_BENEFICIARIOS: u32 = 5;
/// Máximo de aportantes distintos por vaca (acota el almacenamiento).
pub const MAX_APORTANTES: u32 = 100;
/// Tiempo que tiene el organizador para liberar después de la fecha límite.
/// Si no lo hace, se abren los reembolsos para que la plata no quede atrapada.
pub const PLAZO_LIBERACION: u64 = 7 * 24 * 60 * 60;
/// Duración máxima de una vaca: 1 año.
pub const DURACION_MAXIMA: u64 = 365 * 24 * 60 * 60;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Usdc,
    Recibo,
    Siguiente,
    Custodia,
    Vaca(u32),
    Aporte(u32, Address),
    Aportantes(u32),
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Estado {
    Abierta = 0,
    Liberada = 1,
    Cancelada = 2,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Beneficiario {
    pub cuenta: Address,
    /// Porcentaje en puntos básicos (7000 = 70%).
    pub bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Vaca {
    pub id: u32,
    pub organizador: Address,
    pub titulo: String,
    pub meta: i128,
    pub fecha_limite: u64,
    pub beneficiarios: Vec<Beneficiario>,
    /// Total aportado históricamente (no baja con los reembolsos).
    pub recaudado: i128,
    /// Total devuelto a aportantes.
    pub devuelto: i128,
    pub estado: Estado,
    pub creada: u64,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
/// Los códigos arrancan en 101 para no confundirse con los errores del
/// contrato USDC (que usa del 1 al 13).
pub enum Error {
    MetaInvalida = 101,
    FechaInvalida = 102,
    BeneficiariosInvalidos = 103,
    TituloInvalido = 104,
    NoExiste = 105,
    NoEstaAbierta = 106,
    FueraDePlazo = 107,
    MontoInvalido = 108,
    MetaNoAlcanzada = 109,
    SinAporte = 110,
    NoReembolsable = 111,
    DemasiadosAportantes = 112,
}

// ---------------------------------------------------------------------------
// Eventos: la página de transparencia los lee para armar la bitácora.
// ---------------------------------------------------------------------------

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VacaCreada {
    #[topic]
    pub id: u32,
    #[topic]
    pub organizador: Address,
    pub meta: i128,
    pub fecha_limite: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Aporte {
    #[topic]
    pub id: u32,
    #[topic]
    pub aportante: Address,
    pub monto: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Liberada {
    #[topic]
    pub id: u32,
    pub monto: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Pago {
    #[topic]
    pub id: u32,
    #[topic]
    pub beneficiario: Address,
    pub monto: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Cancelada {
    #[topic]
    pub id: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Reembolso {
    #[topic]
    pub id: u32,
    #[topic]
    pub aportante: Address,
    pub monto: i128,
}

#[contract]
pub struct VacaContract;

// ---------------------------------------------------------------------------
// Utilidades de almacenamiento
// ---------------------------------------------------------------------------

fn extender_instancia(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_UMBRAL, TTL_EXTENDER);
}

fn guardar<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &DataKey, v: &V) {
    env.storage().persistent().set(key, v);
    env.storage()
        .persistent()
        .extend_ttl(key, TTL_UMBRAL, TTL_EXTENDER);
}

fn leer_vaca(env: &Env, id: u32) -> Vaca {
    let key = DataKey::Vaca(id);
    match env.storage().persistent().get::<_, Vaca>(&key) {
        Some(v) => {
            env.storage()
                .persistent()
                .extend_ttl(&key, TTL_UMBRAL, TTL_EXTENDER);
            v
        }
        None => panic_with_error!(env, Error::NoExiste),
    }
}

fn usdc(env: &Env) -> token::Client<'_> {
    let id: Address = env.storage().instance().get(&DataKey::Usdc).unwrap();
    token::Client::new(env, &id)
}

fn recibo(env: &Env) -> ReciboClient<'_> {
    let id: Address = env.storage().instance().get(&DataKey::Recibo).unwrap();
    ReciboClient::new(env, &id)
}

fn custodia(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::Custodia).unwrap_or(0)
}

/// ¿Se puede pedir la devolución en esta vaca?
fn es_reembolsable(env: &Env, vaca: &Vaca) -> bool {
    let ahora = env.ledger().timestamp();
    match vaca.estado {
        Estado::Cancelada => true,
        Estado::Liberada => false,
        Estado::Abierta => {
            // Venció sin llegar a la meta...
            (ahora >= vaca.fecha_limite && vaca.recaudado < vaca.meta)
                // ...o llegó a la meta pero el organizador nunca liberó.
                || ahora >= vaca.fecha_limite + PLAZO_LIBERACION
        }
    }
}

fn validar_beneficiarios(env: &Env, organizador: &Address, lista: &Vec<Beneficiario>) {
    let n = lista.len();
    if n == 0 || n > MAX_BENEFICIARIOS {
        panic_with_error!(env, Error::BeneficiariosInvalidos);
    }
    let yo = env.current_contract_address();
    let mut suma: u32 = 0;
    for i in 0..n {
        let b = lista.get_unchecked(i);
        if b.bps == 0 || b.bps > BPS_TOTAL || &b.cuenta == organizador || b.cuenta == yo {
            panic_with_error!(env, Error::BeneficiariosInvalidos);
        }
        for j in (i + 1)..n {
            if lista.get_unchecked(j).cuenta == b.cuenta {
                panic_with_error!(env, Error::BeneficiariosInvalidos);
            }
        }
        suma += b.bps;
    }
    if suma != BPS_TOTAL {
        panic_with_error!(env, Error::BeneficiariosInvalidos);
    }
}

#[contractimpl]
impl VacaContract {
    /// Recibe el USDC que va a custodiar y el hash del wasm del token VACA.
    /// El propio contrato despliega el token y queda como su único admin:
    /// así se garantiza que **solo este contrato** puede acuñar recibos.
    pub fn __constructor(env: Env, usdc: Address, recibo_wasm: BytesN<32>) {
        let yo = env.current_contract_address();
        let recibo = env
            .deployer()
            .with_current_contract(BytesN::from_array(&env, &[0u8; 32]))
            .deploy_v2(recibo_wasm, (yo,));
        env.storage().instance().set(&DataKey::Usdc, &usdc);
        env.storage().instance().set(&DataKey::Recibo, &recibo);
        env.storage().instance().set(&DataKey::Siguiente, &0u32);
        env.storage().instance().set(&DataKey::Custodia, &0i128);
        extender_instancia(&env);
    }

    /// Crea una vaca nueva. Las reglas (meta, fecha, beneficiarios) quedan
    /// fijas para siempre: no existe ninguna función para cambiarlas.
    pub fn crear(
        env: Env,
        organizador: Address,
        titulo: String,
        meta: i128,
        fecha_limite: u64,
        beneficiarios: Vec<Beneficiario>,
    ) -> u32 {
        organizador.require_auth();

        if titulo.len() == 0 || titulo.len() > 64 {
            panic_with_error!(&env, Error::TituloInvalido);
        }
        if meta <= 0 {
            panic_with_error!(&env, Error::MetaInvalida);
        }
        let ahora = env.ledger().timestamp();
        if fecha_limite <= ahora || fecha_limite > ahora + DURACION_MAXIMA {
            panic_with_error!(&env, Error::FechaInvalida);
        }
        validar_beneficiarios(&env, &organizador, &beneficiarios);

        let id: u32 = env.storage().instance().get(&DataKey::Siguiente).unwrap();
        let vaca = Vaca {
            id,
            organizador: organizador.clone(),
            titulo,
            meta,
            fecha_limite,
            beneficiarios,
            recaudado: 0,
            devuelto: 0,
            estado: Estado::Abierta,
            creada: ahora,
        };
        guardar(&env, &DataKey::Vaca(id), &vaca);
        guardar(&env, &DataKey::Aportantes(id), &Vec::<Address>::new(&env));
        env.storage().instance().set(&DataKey::Siguiente, &(id + 1));
        extender_instancia(&env);

        VacaCreada {
            id,
            organizador,
            meta,
            fecha_limite,
        }
        .publish(&env);
        id
    }

    /// Aporta `monto` USDC a la vaca `id`.
    ///
    /// Antes, `aportante` debe haber hecho `approve` sobre el contrato USDC
    /// a favor de este contrato. Aquí el contrato cobra con `transfer_from`.
    /// Se exige la firma del aportante: nadie puede usar el `approve` de otra
    /// persona para meter su plata en una vaca que no eligió.
    pub fn aportar(env: Env, id: u32, aportante: Address, monto: i128) {
        aportante.require_auth();
        if monto <= 0 {
            panic_with_error!(&env, Error::MontoInvalido);
        }
        let mut vaca = leer_vaca(&env, id);
        if vaca.estado != Estado::Abierta {
            panic_with_error!(&env, Error::NoEstaAbierta);
        }
        if env.ledger().timestamp() >= vaca.fecha_limite {
            panic_with_error!(&env, Error::FueraDePlazo);
        }

        // Efectos primero...
        let key = DataKey::Aporte(id, aportante.clone());
        let previo: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        if previo == 0 {
            let mut lista = Self::aportantes(env.clone(), id);
            if lista.len() >= MAX_APORTANTES {
                panic_with_error!(&env, Error::DemasiadosAportantes);
            }
            lista.push_back(aportante.clone());
            guardar(&env, &DataKey::Aportantes(id), &lista);
        }
        guardar(&env, &key, &(previo + monto));
        vaca.recaudado += monto;
        guardar(&env, &DataKey::Vaca(id), &vaca);
        env.storage()
            .instance()
            .set(&DataKey::Custodia, &(custodia(&env) + monto));
        extender_instancia(&env);

        // ...interacciones después: cobrar con transfer_from y acuñar recibo.
        let yo = env.current_contract_address();
        usdc(&env).transfer_from(&yo, &aportante, &yo, &monto);
        recibo(&env).mint(&aportante, &monto);

        Aporte {
            id,
            aportante,
            monto,
        }
        .publish(&env);
    }

    /// Libera lo recaudado y lo **reparte** entre los beneficiarios según sus
    /// porcentajes. Condiciones:
    /// * solo el organizador puede pedirlo;
    /// * la meta tiene que estar alcanzada;
    /// * a más tardar 7 días después de la fecha límite;
    /// * una sola vez.
    pub fn liberar(env: Env, id: u32) {
        let mut vaca = leer_vaca(&env, id);
        vaca.organizador.require_auth();
        if vaca.estado != Estado::Abierta {
            panic_with_error!(&env, Error::NoEstaAbierta);
        }
        if vaca.recaudado < vaca.meta {
            panic_with_error!(&env, Error::MetaNoAlcanzada);
        }
        if env.ledger().timestamp() >= vaca.fecha_limite + PLAZO_LIBERACION {
            panic_with_error!(&env, Error::FueraDePlazo);
        }

        let total = vaca.recaudado - vaca.devuelto;
        vaca.estado = Estado::Liberada;
        guardar(&env, &DataKey::Vaca(id), &vaca);
        env.storage()
            .instance()
            .set(&DataKey::Custodia, &(custodia(&env) - total));
        extender_instancia(&env);

        let yo = env.current_contract_address();
        let usdc = usdc(&env);
        let n = vaca.beneficiarios.len();
        let mut pagado: i128 = 0;
        for i in 0..n {
            let b = vaca.beneficiarios.get_unchecked(i);
            // El último se lleva el resto para que no queden centavos atrapados.
            let monto = if i == n - 1 {
                total - pagado
            } else {
                total * (b.bps as i128) / (BPS_TOTAL as i128)
            };
            pagado += monto;
            usdc.transfer(&yo, &b.cuenta, &monto);
            Pago {
                id,
                beneficiario: b.cuenta,
                monto,
            }
            .publish(&env);
        }
        Liberada { id, monto: total }.publish(&env);
    }

    /// El organizador cancela la vaca y se abren los reembolsos.
    pub fn cancelar(env: Env, id: u32) {
        let mut vaca = leer_vaca(&env, id);
        vaca.organizador.require_auth();
        if vaca.estado != Estado::Abierta {
            panic_with_error!(&env, Error::NoEstaAbierta);
        }
        vaca.estado = Estado::Cancelada;
        guardar(&env, &DataKey::Vaca(id), &vaca);
        Cancelada { id }.publish(&env);
    }

    /// Devuelve a `aportante` exactamente lo que aportó y quema sus recibos.
    /// Solo el propio aportante puede pedir su devolución.
    pub fn reembolsar(env: Env, id: u32, aportante: Address) -> i128 {
        aportante.require_auth();
        let mut vaca = leer_vaca(&env, id);
        if !es_reembolsable(&env, &vaca) {
            panic_with_error!(&env, Error::NoReembolsable);
        }
        let key = DataKey::Aporte(id, aportante.clone());
        let monto: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        if monto <= 0 {
            panic_with_error!(&env, Error::SinAporte);
        }

        // Efectos primero: el aporte queda en cero antes de mover la plata,
        // así un segundo reembolso es imposible.
        guardar(&env, &key, &0i128);
        vaca.devuelto += monto;
        guardar(&env, &DataKey::Vaca(id), &vaca);
        env.storage()
            .instance()
            .set(&DataKey::Custodia, &(custodia(&env) - monto));
        extender_instancia(&env);

        let yo = env.current_contract_address();
        usdc(&env).transfer(&yo, &aportante, &monto);
        recibo(&env).clawback(&aportante, &monto);

        Reembolso {
            id,
            aportante,
            monto,
        }
        .publish(&env);
        monto
    }

    // -----------------------------------------------------------------------
    // Lecturas
    // -----------------------------------------------------------------------

    pub fn vaca(env: Env, id: u32) -> Vaca {
        leer_vaca(&env, id)
    }

    pub fn reembolsable(env: Env, id: u32) -> bool {
        es_reembolsable(&env, &leer_vaca(&env, id))
    }

    pub fn total_vacas(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::Siguiente).unwrap_or(0)
    }

    /// Lista paginada de vacas, de la más nueva a la más vieja.
    pub fn vacas(env: Env, desde: u32, cantidad: u32) -> Vec<Vaca> {
        let total: u32 = env.storage().instance().get(&DataKey::Siguiente).unwrap_or(0);
        let mut out = Vec::new(&env);
        let cantidad = if cantidad > 20 { 20 } else { cantidad };
        let mut i = desde;
        while i < total && out.len() < cantidad {
            let id = total - 1 - i;
            out.push_back(leer_vaca(&env, id));
            i += 1;
        }
        out
    }

    pub fn aporte(env: Env, id: u32, cuenta: Address) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::Aporte(id, cuenta))
            .unwrap_or(0)
    }

    pub fn aportantes(env: Env, id: u32) -> Vec<Address> {
        env.storage()
            .persistent()
            .get(&DataKey::Aportantes(id))
            .unwrap_or(Vec::new(&env))
    }

    /// Lo que el contrato dice que custodia. La página de transparencia lo
    /// compara contra el saldo real de USDC del contrato.
    pub fn custodia(env: Env) -> i128 {
        custodia(&env)
    }

    pub fn usdc(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Usdc).unwrap()
    }

    pub fn recibo(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Recibo).unwrap()
    }
}

mod test;
