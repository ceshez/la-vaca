#![no_std]
//! # Token VACA — recibo de aporte
//!
//! Cada vez que alguien aporta USDC a una vaca, el contrato `vaca` le acuña
//! la misma cantidad de VACA como comprobante. Reglas:
//!
//! * El **único** que puede acuñar es el `admin`, que se fija en el
//!   constructor y no se puede cambiar. En el despliegue real el admin es el
//!   contrato `vaca` (él mismo despliega este token), así que ninguna persona
//!   puede inventarse recibos.
//! * Si te devuelven tu aporte, el contrato quema tus recibos.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address,
    Env, String,
};

const DIA_EN_LEDGERS: u32 = 17_280;
const TTL_UMBRAL: u32 = 30 * DIA_EN_LEDGERS;
const TTL_EXTENDER: u32 = 120 * DIA_EN_LEDGERS;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Admin,
    Supply,
    Balance(Address),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum TokenError {
    MontoInvalido = 1,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Acunado {
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contract]
pub struct VacaToken;

fn leer_saldo(env: &Env, id: &Address) -> i128 {
    let key = DataKey::Balance(id.clone());
    match env.storage().persistent().get::<_, i128>(&key) {
        Some(v) => {
            env.storage()
                .persistent()
                .extend_ttl(&key, TTL_UMBRAL, TTL_EXTENDER);
            v
        }
        None => 0,
    }
}

fn escribir_saldo(env: &Env, id: &Address, monto: i128) {
    let key = DataKey::Balance(id.clone());
    env.storage().persistent().set(&key, &monto);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_UMBRAL, TTL_EXTENDER);
}

fn supply(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::Supply).unwrap_or(0)
}

fn admin(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Admin).unwrap()
}

fn extender_instancia(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_UMBRAL, TTL_EXTENDER);
}

#[contractimpl]
impl VacaToken {
    /// El admin queda fijo para siempre: no existe `set_admin`.
    pub fn __constructor(env: Env, admin: Address) {
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::Supply, &0i128);
    }

    /// Acuña recibos. Solo el admin (el contrato `vaca`).
    pub fn mint(env: Env, to: Address, amount: i128) {
        admin(&env).require_auth();
        if amount <= 0 {
            panic_with_error!(&env, TokenError::MontoInvalido);
        }
        escribir_saldo(&env, &to, leer_saldo(&env, &to) + amount);
        env.storage()
            .instance()
            .set(&DataKey::Supply, &(supply(&env) + amount));
        extender_instancia(&env);
        Acunado { to, amount }.publish(&env);
    }

    pub fn admin(env: Env) -> Address {
        admin(&env)
    }

    pub fn balance(env: Env, id: Address) -> i128 {
        leer_saldo(&env, &id)
    }

    pub fn total_supply(env: Env) -> i128 {
        supply(&env)
    }

    pub fn decimals(_env: Env) -> u32 {
        7
    }

    pub fn name(env: Env) -> String {
        String::from_str(&env, "Recibo La Vaca")
    }

    pub fn symbol(env: Env) -> String {
        String::from_str(&env, "VACA")
    }
}

mod test;
