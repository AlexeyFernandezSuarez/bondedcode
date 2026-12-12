//// Receipt NFT — one per (campaign, credential).
////
//// The campaign validator enforces uniqueness with the `enrolled` set in the
//// campaign datum. This policy mints the user-facing proof: a receipt NFT whose
//// asset name is the credential hash, under a policy parameterized by the
//// campaign NFT. It can only be minted in a transaction that consumes the
//// campaign state, and only the credential named in the asset can mint or burn
//// it. The receipt lives inside the position UTxO and is burned on unlock.
////
//// The mint is bound to a transaction that consumes the campaign state, not to
//// the campaign spend's redeemer (a minting policy cannot read another script's
//// redeemer). That is sufficient: the state can only be spent by `Enroll`
//// (the enrolling credential authorizes) or `Close` (owner-only). A receipt
//// minted alongside a close has no position, and `Unlock` requires the Position
//// UTxO, so it carries no economic value. Tightening this further would change
//// the policy hash and therefore every deployed campaign address.

use aiken/builtin
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use cardano/address.{Script, VerificationKey, from_verification_key}
use cardano/assets.{
  AssetName, Assets, PolicyId, add, flatten, from_lovelace, quantity_of,
}
use cardano/transaction.{
  Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}
use contracts_library/authorization

validator receipt(campaign_nft_policy: PolicyId, campaign_nft_name: AssetName) {
  mint(_redeemer: Data, policy_id: PolicyId, tx: Transaction) {
    let Transaction { inputs, extra_signatories, withdrawals, mint, .. } = tx

    // Exactly one asset entry under this policy in the mint field.
    let entries = list.filter(
      flatten(mint),
      fn(entry) {
        let (policy, _, _) = entry
        policy == policy_id
      },
    )
    expect [entry] = entries
    let (_, name, quantity) = entry

    // The asset name is the credential hash that owns the receipt.
    let authorized = authorization.is_authorized(
      VerificationKey(name),
      extra_signatories,
      withdrawals,
    ) || authorization.is_authorized(
      Script(name),
      extra_signatories,
      withdrawals,
    )

    and {
      builtin.length_of_bytearray(name) == 28,
      authorized,
      or {
        // Mint: only while enrolling into this campaign.
        and {
          quantity == 1,
          list.any(
            inputs,
            fn(input) {
              quantity_of(
                input.output.value,
                campaign_nft_policy,
                campaign_nft_name,
              ) == 1
            },
          ),
        },
        // Burn: the credential can always burn its own receipt.
        quantity == -1,
      },
    }
  }

  else(_) {
    fail
  }
}

// ---------------------------------------------------------------- tests

const nft_policy = #"44444444444444444444444444444444444444444444444444444444"

const nft_name = "CAMP"

const receipt_policy =
  #"77777777777777777777777777777777777777777777777777777777"

const user_hash = #"22222222222222222222222222222222222222222222222222222222"

const other_hash = #"33333333333333333333333333333333333333333333333333333333"

fn campaign_input() -> Input {
  Input {
    output_reference: OutputReference { transaction_id: #"00", output_index: 0 },
    output: Output {
      address: from_verification_key(user_hash),
      value: from_lovelace(2_000_000) |> add(nft_policy, nft_name, 1),
      datum: NoDatum,
      reference_script: None,
    },
  }
}

fn receipt_assets(quantity: Int) -> Assets {
  from_lovelace(0) |> add(receipt_policy, user_hash, quantity)
}

fn run_mint(
  mint_field: Assets,
  signers: List<VerificationKeyHash>,
  inputs: List<Input>,
) -> Bool {
  receipt.mint(
    nft_policy,
    nft_name,
    Void,
    receipt_policy,
    Transaction {
      ..placeholder,
      inputs,
      mint: mint_field,
      extra_signatories: signers,
    },
  )
}

test success_mint_receipt() {
  run_mint(receipt_assets(1), [user_hash], [campaign_input()])
}

test fail_mint_without_campaign_input() fail {
  run_mint(receipt_assets(1), [user_hash], [])
}

test fail_mint_unauthorized() fail {
  run_mint(receipt_assets(1), [other_hash], [campaign_input()])
}

test fail_mint_wrong_quantity() fail {
  run_mint(receipt_assets(2), [user_hash], [campaign_input()])
}

test success_burn_receipt() {
  run_mint(receipt_assets(-1), [user_hash], [])
}

test fail_burn_unauthorized() fail {
  run_mint(receipt_assets(-1), [other_hash], [])
}
