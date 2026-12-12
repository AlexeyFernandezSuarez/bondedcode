//// Dev-only one-shot fungible token policy. Mints `quantity` of `token_name`
//// when the seed UTxO is consumed, so the demo can create the reward asset on
//// preprod without depending on a third-party token.

use aiken/collection/list
use cardano/assets.{PolicyId, quantity_of}
use cardano/transaction.{OutputReference, Transaction}

/// Mint consumes the seed UTxO exactly once; burn only allows the negative
/// quantity, so the demo token cannot be inflated later.
pub type Action {
  Mint
  Burn
}

validator test_token(
  token_name: ByteArray,
  utxo_ref: OutputReference,
  quantity: Int,
) {
  mint(redeemer: Action, policy_id: PolicyId, tx: Transaction) {
    let Transaction { inputs, mint, .. } = tx
    when redeemer is {
      Mint -> {
        expect Some(_) = list.find(
          inputs,
          fn(input) { input.output_reference == utxo_ref },
        )
        quantity_of(mint, policy_id, token_name) == quantity
      }
      Burn -> quantity_of(mint, policy_id, token_name) == -quantity
    }
  }

  else(_) {
    fail
  }
}
