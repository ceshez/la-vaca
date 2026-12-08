#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    Address, Env, IntoVal,
};

fn setup() -> (Env, Address, Address, VacaTokenClient<'static>) {
    let env = Env::default();
    let admin = Address::generate(&env);
    let id = env.register(VacaToken, (&admin,));
    let client = VacaTokenClient::new(&env, &id);
    (env, admin, id, client)
}

#[test]
fn admin_acuna_y_quema() {
    let (env, _admin, _id, client) = setup();
    env.mock_all_auths();
    let ana = Address::generate(&env);

    client.mint(&ana, &100);
    assert_eq!(client.balance(&ana), 100);
    assert_eq!(client.total_supply(), 100);

    client.clawback(&ana, &40);
    assert_eq!(client.balance(&ana), 60);
    assert_eq!(client.total_supply(), 60);
    assert_eq!(client.symbol(), String::from_str(&env, "VACA"));
}

#[test]
fn nadie_mas_puede_acunar() {
    let (env, _admin, id, client) = setup();
    let pirata = Address::generate(&env);

    // El pirata firma su propia llamada a `mint`, pero el token exige la
    // firma del admin, así que falla.
    env.mock_auths(&[MockAuth {
        address: &pirata,
        invoke: &MockAuthInvoke {
            contract: &id,
            fn_name: "mint",
            args: (&pirata, 1_000_000i128).into_val(&env),
            sub_invokes: &[],
        },
    }]);
    assert!(client.try_mint(&pirata, &1_000_000).is_err());
    assert_eq!(client.balance(&pirata), 0);
}

#[test]
fn los_recibos_no_se_transfieren() {
    let (env, _admin, _id, client) = setup();
    env.mock_all_auths();
    let ana = Address::generate(&env);
    let beto = Address::generate(&env);
    client.mint(&ana, &50);

    assert_eq!(
        client.try_transfer(&ana, &beto, &10),
        Err(Ok(TokenError::NoTransferible.into()))
    );
    assert!(client.try_approve(&ana, &beto, &10, &100).is_err());
    assert_eq!(client.balance(&beto), 0);
}

#[test]
fn no_se_quema_mas_de_lo_que_hay() {
    let (env, _admin, _id, client) = setup();
    env.mock_all_auths();
    let ana = Address::generate(&env);
    client.mint(&ana, &10);
    assert_eq!(
        client.try_clawback(&ana, &11),
        Err(Ok(TokenError::SaldoInsuficiente.into()))
    );
}
