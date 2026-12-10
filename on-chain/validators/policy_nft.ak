use aiken/collection/list
use cardano/assets.{PolicyId}
use cardano/transaction.{OutputReference, Transaction}

// One-shot minting policy for the campaign NFT (reused from the scaffold).
//
// The policy is parameterised by a funding UTxO. Minting is only valid when that
// UTxO is consumed, so the same policy can never mint twice. Burning is allowed
// so a campaign can retire its state token if needed.
pub type Action {
  Mint
  Burn
}

validator policy_nft(token_name: ByteArray, utxo_ref: OutputReference) {
  mint(redeemer: Action, policy_id: PolicyId, tx: Transaction) {
    let Transaction { inputs, mint, .. } = tx
    let quantity = assets.quantity_of(mint, policy_id, token_name)
    when redeemer is {
      Mint -> {
        expect Some(_) = list.find(
          inputs,
          fn(input) { input.output_reference == utxo_ref },
        )
        quantity == 1
      }
      Burn -> quantity == -1
    }
  }

  else(_) {
    fail
  }
}
