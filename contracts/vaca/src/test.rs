#![cfg(test)]
//! Tests de La Vaca.
//!
//! Antes de correrlos hay que compilar el token a wasm, porque el contrato
//! `vaca` lo despliega en su constructor:
//!
//! ```text
//! stellar contract build --out-dir target/wasm
//! cargo test
//! ```

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Env, IntoVal, String,
};

mod vaca_token {
    soroban_sdk::contractimport!(file = "../../target/wasm/vaca_token.wasm");
}

/// 1 USDC con 7 decimales.
const U: i128 = 10_000_000;
const AHORA: u64 = 1_800_000_000;
const DIA: u64 = 24 * 60 * 60;

struct Prueba {
    env: Env,
    vaca: VacaContractClient<'static>,
    vaca_id: Address,
    usdc: TokenClient<'static>,
    recibo: vaca_token::Client<'static>,
    organizador: Address,
    hotel: Address,
    buseta: Address,
}

fn preparar() -> Prueba {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(AHORA);

    let emisor = Address::generate(&env);
    let usdc_id = env.register_stellar_asset_contract_v2(emisor).address();
    let wasm = env.deployer().upload_contract_wasm(vaca_token::WASM);
    let vaca_id = env.register(VacaContract, (&usdc_id, &wasm));
    let vaca = VacaContractClient::new(&env, &vaca_id);
    let recibo = vaca_token::Client::new(&env, &vaca.recibo());

    Prueba {
        usdc: TokenClient::new(&env, &usdc_id),
        organizador: Address::generate(&env),
        hotel: Address::generate(&env),
        buseta: Address::generate(&env),
        env,
        vaca,
        vaca_id,
        recibo,
    }
}

impl Prueba {
    /// Crea una persona con `usdc` dólares en su billetera.
    fn persona(&self, usdc: i128) -> Address {
        let p = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.usdc.address).mint(&p, &(usdc * U));
        p
    }

    /// Vaca para un paseo: meta 30 USDC, 10 días, 70% hotel / 30% buseta.
    fn vaca_paseo(&self) -> u32 {
        self.vaca.crear(
            &self.organizador,
            &String::from_str(&self.env, "Paseo a Monteverde"),
            &(30 * U),
            &(AHORA + 10 * DIA),
            &vec![
                &self.env,
                Beneficiario { cuenta: self.hotel.clone(), bps: 7_000 },
                Beneficiario { cuenta: self.buseta.clone(), bps: 3_000 },
            ],
        )
    }

    /// approve + aportar, como lo hace el frontend.
    fn aportar(&self, id: u32, quien: &Address, usdc: i128) {
        let vence = self.env.ledger().sequence() + 1_000;
        self.usdc.approve(quien, &self.vaca_id, &(usdc * U), &vence);
        self.vaca.aportar(&id, quien, &(usdc * U));
    }

    fn adelantar(&self, segundos: u64) {
        let t = self.env.ledger().timestamp();
        self.env.ledger().set_timestamp(t + segundos);
    }

    /// Invariante: lo que el contrato dice custodiar es igual a su saldo real.
    fn cuadra(&self) {
        assert_eq!(self.vaca.custodia(), self.usdc.balance(&self.vaca_id));
    }
}

// ---------------------------------------------------------------------------
// Flujos normales
// ---------------------------------------------------------------------------

#[test]
fn llega_a_la_meta_y_reparte_70_30() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    let beto = t.persona(50);

    t.aportar(id, &ana, 20);
    t.aportar(id, &beto, 10);
    t.cuadra();
    assert_eq!(t.usdc.balance(&t.vaca_id), 30 * U);
    assert_eq!(t.recibo.balance(&ana), 20 * U);
    assert_eq!(t.recibo.balance(&beto), 10 * U);
    assert_eq!(t.vaca.aportantes(&id).len(), 2);

    t.vaca.liberar(&id);

    assert_eq!(t.usdc.balance(&t.hotel), 21 * U);
    assert_eq!(t.usdc.balance(&t.buseta), 9 * U);
    assert_eq!(t.usdc.balance(&t.vaca_id), 0);
    assert_eq!(t.vaca.vaca(&id).estado, Estado::Liberada);
    t.cuadra();
}

#[test]
fn reparto_sin_centavos_atrapados() {
    let t = preparar();
    let id = t.vaca.crear(
        &t.organizador,
        &String::from_str(&t.env, "Tres partes"),
        &1,
        &(AHORA + DIA),
        &vec![
            &t.env,
            Beneficiario { cuenta: t.hotel.clone(), bps: 3_333 },
            Beneficiario { cuenta: t.buseta.clone(), bps: 6_667 },
        ],
    );
    let ana = t.persona(1);
    // 10 unidades mínimas: 3_333 bps da 3,333 -> 3 y el último se lleva 7.
    t.usdc.approve(&ana, &t.vaca_id, &10, &(t.env.ledger().sequence() + 10));
    t.vaca.aportar(&id, &ana, &10);
    t.vaca.liberar(&id);
    assert_eq!(t.usdc.balance(&t.hotel) + t.usdc.balance(&t.buseta), 10);
    assert_eq!(t.usdc.balance(&t.vaca_id), 0);
}

#[test]
fn no_llega_a_la_meta_y_cada_quien_recupera_lo_suyo() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    let beto = t.persona(50);
    t.aportar(id, &ana, 12);
    t.aportar(id, &beto, 5);

    assert!(!t.vaca.reembolsable(&id));
    t.adelantar(11 * DIA);
    assert!(t.vaca.reembolsable(&id));

    assert_eq!(t.vaca.reembolsar(&id, &ana), 12 * U);
    assert_eq!(t.vaca.reembolsar(&id, &beto), 5 * U);

    assert_eq!(t.usdc.balance(&ana), 50 * U);
    assert_eq!(t.usdc.balance(&beto), 50 * U);
    assert_eq!(t.recibo.balance(&ana), 0);
    assert_eq!(t.recibo.total_supply(), 0);
    t.cuadra();
}

#[test]
fn cancelar_abre_los_reembolsos() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    t.aportar(id, &ana, 40);

    t.vaca.cancelar(&id);
    assert_eq!(t.vaca.vaca(&id).estado, Estado::Cancelada);
    t.vaca.reembolsar(&id, &ana);
    assert_eq!(t.usdc.balance(&ana), 50 * U);
    // Una vaca cancelada ya no recibe aportes ni se libera.
    assert_eq!(t.vaca.try_liberar(&id), Err(Ok(Error::NoEstaAbierta.into())));
    t.cuadra();
}

#[test]
fn si_el_organizador_no_libera_la_plata_no_queda_atrapada() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    t.aportar(id, &ana, 30);

    // Meta alcanzada, venció hace 3 días: todavía no hay reembolsos.
    t.adelantar(13 * DIA);
    assert!(!t.vaca.reembolsable(&id));
    // Pasaron más de 7 días tras la fecha límite sin liberar: se abren.
    t.adelantar(5 * DIA);
    assert!(t.vaca.reembolsable(&id));
    assert_eq!(t.vaca.try_liberar(&id), Err(Ok(Error::FueraDePlazo.into())));
    t.vaca.reembolsar(&id, &ana);
    assert_eq!(t.usdc.balance(&ana), 50 * U);
}

// ---------------------------------------------------------------------------
// Seguridad: gente sin permiso intentando mover fondos
// ---------------------------------------------------------------------------

#[test]
fn un_extrano_no_puede_liberar_los_fondos() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    t.aportar(id, &ana, 30);

    // El extraño firma la llamada, pero el contrato exige la firma del
    // organizador guardado en la vaca.
    let extrano = Address::generate(&t.env);
    t.env.mock_auths(&[MockAuth {
        address: &extrano,
        invoke: &MockAuthInvoke {
            contract: &t.vaca_id,
            fn_name: "liberar",
            args: (id,).into_val(&t.env),
            sub_invokes: &[],
        },
    }]);
    assert!(t.vaca.try_liberar(&id).is_err());

    // Nada se movió.
    assert_eq!(t.usdc.balance(&t.vaca_id), 30 * U);
    assert_eq!(t.usdc.balance(&t.hotel), 0);
    assert_eq!(t.vaca.vaca(&id).estado, Estado::Abierta);
}

#[test]
fn un_extrano_no_puede_cancelar() {
    let t = preparar();
    let id = t.vaca_paseo();
    let extrano = Address::generate(&t.env);
    t.env.mock_auths(&[MockAuth {
        address: &extrano,
        invoke: &MockAuthInvoke {
            contract: &t.vaca_id,
            fn_name: "cancelar",
            args: (id,).into_val(&t.env),
            sub_invokes: &[],
        },
    }]);
    assert!(t.vaca.try_cancelar(&id).is_err());
    assert_eq!(t.vaca.vaca(&id).estado, Estado::Abierta);
}

#[test]
fn nadie_puede_cobrar_el_reembolso_de_otra_persona() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    t.aportar(id, &ana, 10);
    t.adelantar(11 * DIA);

    let pirata = Address::generate(&t.env);
    t.env.mock_auths(&[MockAuth {
        address: &pirata,
        invoke: &MockAuthInvoke {
            contract: &t.vaca_id,
            fn_name: "reembolsar",
            args: (id, ana.clone()).into_val(&t.env),
            sub_invokes: &[],
        },
    }]);
    assert!(t.vaca.try_reembolsar(&id, &ana).is_err());
    assert_eq!(t.usdc.balance(&t.vaca_id), 10 * U);

    // Y si pide para sí mismo, no tiene nada que reclamar.
    t.env.mock_all_auths();
    assert_eq!(t.vaca.try_reembolsar(&id, &pirata), Err(Ok(Error::SinAporte.into())));
}

#[test]
fn nadie_puede_usar_el_approve_de_otra_persona() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    // Ana autorizó al contrato a cobrarle 50 USDC...
    t.usdc
        .approve(&ana, &t.vaca_id, &(50 * U), &(t.env.ledger().sequence() + 1_000));

    // ...y un pirata intenta usar esa autorización para meter la plata de
    // Ana en la vaca. El contrato exige la firma de Ana: falla.
    let pirata = Address::generate(&t.env);
    t.env.mock_auths(&[MockAuth {
        address: &pirata,
        invoke: &MockAuthInvoke {
            contract: &t.vaca_id,
            fn_name: "aportar",
            args: (id, ana.clone(), 50 * U).into_val(&t.env),
            sub_invokes: &[],
        },
    }]);
    assert!(t.vaca.try_aportar(&id, &ana, &(50 * U)).is_err());
    assert_eq!(t.usdc.balance(&ana), 50 * U);
    assert_eq!(t.usdc.balance(&t.vaca_id), 0);
}

#[test]
fn sin_approve_no_hay_cobro() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    // Ana firma, pero nunca hizo approve: transfer_from falla.
    assert!(t.vaca.try_aportar(&id, &ana, &(10 * U)).is_err());
    assert_eq!(t.usdc.balance(&ana), 50 * U);
}

#[test]
fn nadie_mas_que_el_contrato_puede_acunar_recibos() {
    let t = preparar();
    assert_eq!(t.recibo.admin(), t.vaca_id);

    let pirata = Address::generate(&t.env);
    t.env.mock_auths(&[MockAuth {
        address: &pirata,
        invoke: &MockAuthInvoke {
            contract: &t.recibo.address,
            fn_name: "mint",
            args: (pirata.clone(), 1_000 * U).into_val(&t.env),
            sub_invokes: &[],
        },
    }]);
    assert!(t.recibo.try_mint(&pirata, &(1_000 * U)).is_err());
    assert_eq!(t.recibo.balance(&pirata), 0);
}

#[test]
fn el_organizador_no_libera_sin_llegar_a_la_meta() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    t.aportar(id, &ana, 29);
    assert_eq!(t.vaca.try_liberar(&id), Err(Ok(Error::MetaNoAlcanzada.into())));
}

#[test]
fn no_se_libera_dos_veces_ni_se_reembolsa_despues() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    t.aportar(id, &ana, 30);
    t.vaca.liberar(&id);
    assert_eq!(t.vaca.try_liberar(&id), Err(Ok(Error::NoEstaAbierta.into())));
    t.adelantar(30 * DIA);
    assert_eq!(t.vaca.try_reembolsar(&id, &ana), Err(Ok(Error::NoReembolsable.into())));
}

#[test]
fn doble_reembolso_falla() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    t.aportar(id, &ana, 10);
    t.vaca.cancelar(&id);
    t.vaca.reembolsar(&id, &ana);
    assert_eq!(t.vaca.try_reembolsar(&id, &ana), Err(Ok(Error::SinAporte.into())));
    assert_eq!(t.usdc.balance(&ana), 50 * U);
}

#[test]
fn no_se_aporta_despues_de_la_fecha_limite() {
    let t = preparar();
    let id = t.vaca_paseo();
    let ana = t.persona(50);
    t.adelantar(10 * DIA);
    t.usdc
        .approve(&ana, &t.vaca_id, &(5 * U), &(t.env.ledger().sequence() + 100));
    assert_eq!(
        t.vaca.try_aportar(&id, &ana, &(5 * U)),
        Err(Ok(Error::FueraDePlazo.into()))
    );
}

// ---------------------------------------------------------------------------
// Validaciones al crear
// ---------------------------------------------------------------------------

#[test]
fn reglas_invalidas_al_crear() {
    let t = preparar();
    let e = &t.env;
    let titulo = String::from_str(e, "Regalo");
    let uno = |cuenta: &Address, bps: u32| {
        vec![e, Beneficiario { cuenta: cuenta.clone(), bps }]
    };

    // Porcentajes que no suman 100%.
    assert_eq!(
        t.vaca.try_crear(&t.organizador, &titulo, &U, &(AHORA + DIA), &uno(&t.hotel, 9_000)),
        Err(Ok(Error::BeneficiariosInvalidos.into()))
    );
    // El organizador no puede ser beneficiario.
    assert_eq!(
        t.vaca.try_crear(&t.organizador, &titulo, &U, &(AHORA + DIA), &uno(&t.organizador, 10_000)),
        Err(Ok(Error::BeneficiariosInvalidos.into()))
    );
    // Beneficiario repetido.
    let repetido = vec![
        e,
        Beneficiario { cuenta: t.hotel.clone(), bps: 5_000 },
        Beneficiario { cuenta: t.hotel.clone(), bps: 5_000 },
    ];
    assert_eq!(
        t.vaca.try_crear(&t.organizador, &titulo, &U, &(AHORA + DIA), &repetido),
        Err(Ok(Error::BeneficiariosInvalidos.into()))
    );
    // Meta en cero y fecha en el pasado.
    assert_eq!(
        t.vaca.try_crear(&t.organizador, &titulo, &0, &(AHORA + DIA), &uno(&t.hotel, 10_000)),
        Err(Ok(Error::MetaInvalida.into()))
    );
    assert_eq!(
        t.vaca.try_crear(&t.organizador, &titulo, &U, &(AHORA - 1), &uno(&t.hotel, 10_000)),
        Err(Ok(Error::FechaInvalida.into()))
    );
    assert_eq!(t.vaca.total_vacas(), 0);
}

#[test]
fn lista_paginada_de_la_mas_nueva_a_la_mas_vieja() {
    let t = preparar();
    t.vaca_paseo();
    t.vaca_paseo();
    t.vaca_paseo();
    let lista = t.vaca.vacas(&0, &2);
    assert_eq!(lista.len(), 2);
    assert_eq!(lista.get_unchecked(0).id, 2);
    assert_eq!(lista.get_unchecked(1).id, 1);
    assert_eq!(t.vaca.vacas(&2, &10).len(), 1);
}
