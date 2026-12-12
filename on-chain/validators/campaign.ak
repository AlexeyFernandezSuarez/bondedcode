//// Vested incentive campaigns — campaign state, positions and enrollment.
////
//// A campaign is one UTxO at this script address carrying a unique campaign
//// NFT. Participants enroll by locking the qualifying asset; the campaign
//// creates a `Position` UTxO (the locked principal) and a ContractsLibrary
//// `linear_vesting` UTxO for the reward. Rewards vest linearly; the campaign
//// owner closes after the enrollment deadline and recovers the unallocated
//// budget.
////
//// The campaign NFT is the on-chain identity that lets the dashboard attribute
//// positions and vesting UTxOs to a campaign — the capability the AlphaGrowth
//// audit found missing on Cardano (§2.3).

use aiken/collection/list
use aiken/crypto.{ScriptHash}
use aiken/interval.{after, between, is_entirely_after, is_entirely_before}
use cardano/address.{
  Address, Credential, Script, VerificationKey, from_script,
  from_verification_key,
}
use cardano/assets.{
  AssetName, Assets, PolicyId, add, flatten, from_lovelace, lovelace_of,
}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}
use contracts_library/authorization
use contracts_library/vesting/types.{VestedAsset, VestingDatum}
use helpers.{
  mock_settings_input, test_settings_policy, test_settings_token_name,
}
use protocol_settings

// ---------------------------------------------------------------- data model

pub type CampaignDatum {
  owner: Credential,
  nft_policy: PolicyId,
  nft_name: AssetName,
  reward_policy: PolicyId,
  reward_name: AssetName,
  reward_per_user: Int,
  budget: Int,
  allocated: Int,
  participants: Int,
  lock_policy: PolicyId,
  lock_name: AssetName,
  lock_amount: Int,
  lock_until: Int,
  vest_start: Int,
  vest_end: Int,
  vest_recovery: Int,
  end: Int,
  // Credential hashes already enrolled in this campaign (permanent uniqueness).
  enrolled: List<ByteArray>,
}

pub type PositionDatum {
  campaign_nft_policy: PolicyId,
  campaign_nft_name: AssetName,
  user: Credential,
  lock_policy: PolicyId,
  lock_name: AssetName,
  lock_amount: Int,
  unlock_at: Int,
}

pub type CampaignState {
  Campaign(CampaignDatum)
  Position(PositionDatum)
}

pub type CampaignRedeemer {
  Enroll { user: Credential }
  Close
  Unlock
}

pub type CampaignParams {
  settings_policy: PolicyId,
  settings_token_name: AssetName,
  vesting_script_hash: ScriptHash,
  // Policy of the per-(campaign, credential) receipt NFT. A parameter, not a
  // datum field: the campaign address commits to it.
  receipt_policy: PolicyId,
}

// ---------------------------------------------------------------- validator

validator campaign(
  settings_policy: PolicyId,
  settings_token_name: AssetName,
  vesting_script_hash: ScriptHash,
  receipt_policy: PolicyId,
) {
  spend(
    datum: Option<Data>,
    redeemer: CampaignRedeemer,
    self_ref: OutputReference,
    tx: Transaction,
  ) {
    validate(
      datum,
      redeemer,
      self_ref,
      tx,
      CampaignParams {
        settings_policy,
        settings_token_name,
        vesting_script_hash,
        receipt_policy,
      },
    )
  }

  else(_) {
    fail
  }
}

/// Pure validation logic, exported so tests can call it with parameters.
pub fn validate(
  datum: Option<Data>,
  redeemer: CampaignRedeemer,
  self_ref: OutputReference,
  tx: Transaction,
  params: CampaignParams,
) -> Bool {
  expect Some(raw_datum) = datum
  expect state: CampaignState = raw_datum

  let  
      Transaction {
        inputs,
        outputs,
        extra_signatories,
        withdrawals,
        validity_range,
        mint,
        ..
      }
    = tx

  expect Some(self_input) = list.find(
    inputs,
    fn(input) { input.output_reference == self_ref },
  )

  when redeemer is {
    // Enroll: create the participant's position and reward vesting.
    //
    // The transaction must consume the campaign state, keep exactly one state
    // output with the same NFT and an unchanged configuration, create exactly
    // one position (with the principal and the receipt NFT) and one vesting
    // UTxO, preserve the unallocated reward, and be authorized by the enrolling
    // credential. The deadline and the protocol pause flag are checked against
    // the transaction's validity interval.
    Enroll { user } -> {
      expect Campaign(c) = state
      let user_hash = credential_hash(user)

      let settings = protocol_settings.read(
        tx,
        params.settings_policy,
        params.settings_token_name,
      )

      // The campaign state output: same script address, same NFT.
      expect Some(state_output) = list.find(
        outputs,
        fn(output) { quantity_of(output.value, c.nft_policy, c.nft_name) == 1 },
      )
      let c2 = decode_campaign(state_output)

      // Exactly one new position output and one vesting output.
      let is_position = fn(output: Output) {
        output.address == self_input.output.address && quantity_of(
          output.value,
          c.nft_policy,
          c.nft_name,
        ) == 0 && quantity_of(output.value, c.lock_policy, c.lock_name) >= c.lock_amount
      }
      expect 1 = list.count(outputs, is_position)
      expect Some(position_output) = list.find(outputs, is_position)
      let p = decode_position(position_output)

      let is_vesting = fn(output: Output) {
        output.address == address.from_script(params.vesting_script_hash) && quantity_of(
          output.value,
          c.nft_policy,
          c.nft_name,
        ) == 0 && quantity_of(output.value, c.reward_policy, c.reward_name) == c.reward_per_user
      }
      expect 1 = list.count(outputs, is_vesting)
      expect Some(vesting_output) = list.find(outputs, is_vesting)
      let vd = decode_vesting(vesting_output)

      and {
        // Campaign is open and not paused.
        !settings.pause_protocol,
        is_entirely_before(validity_range, c.end),
        is_entirely_before(validity_range, c.lock_until),
        // Participant authorization (key or script credential).
        authorization.is_authorized(user, extra_signatories, withdrawals),
        // Campaign invariants.
        c.reward_per_user > 0,
        c.lock_amount > 0,
        // One enrollment per credential per campaign, forever.
        !list.any(c.enrolled, fn(h) { h == user_hash }),
        c.allocated >= 0,
        c.allocated + c.reward_per_user <= c.budget,
        c.end <= c.vest_start,
        c.vest_start < c.vest_end,
        c.vest_end < c.vest_recovery,
        // The campaign input holds the NFT and enough reward budget.
        quantity_of(self_input.output.value, c.nft_policy, c.nft_name) == 1,
        quantity_of(self_input.output.value, c.reward_policy, c.reward_name) >= c.reward_per_user,
        // The state output preserves the config, updates counters, and holds
        // exactly the unallocated budget. It also keeps at least the ADA it
        // had: the ledger balances the transaction, so without this check an
        // enrollment could route the campaign's min-ADA to the caller.
        state_output.address == self_input.output.address,
        quantity_of(state_output.value, c.nft_policy, c.nft_name) == 1,
        lovelace_of(state_output.value) >= lovelace_of(self_input.output.value),
        quantity_of(state_output.value, c.reward_policy, c.reward_name) == c.budget - (
          c.allocated + c.reward_per_user
        ),
        c2 == CampaignDatum {
          ..c,
          allocated: c.allocated + c.reward_per_user,
          participants: c.participants + 1,
          enrolled: list.push(c.enrolled, user_hash),
        },
        // The position locks exactly the qualifying asset for this user and
        // carries exactly one receipt NFT for (campaign, credential).
        params.receipt_policy != "",
        // Only the enrolling credential's receipt may be minted here, and no
        // other receipt-policy asset can be created in the same transaction.
        // This binds the receipt mint to the enrollment shape instead of
        // trusting the receipt policy's weaker "campaign NFT input" rule.
        quantity_of(mint, params.receipt_policy, user_hash) == 1,
        only_receipt_for(mint, params.receipt_policy, user_hash),
        p == expected_position(c, user),
        quantity_of(position_output.value, c.lock_policy, c.lock_name) >= c.lock_amount,
        quantity_of(position_output.value, params.receipt_policy, user_hash) == 1,
        // The vesting UTxO matches the campaign schedule and amount.
        vd == expected_vesting(c, user),
        quantity_of(vesting_output.value, c.reward_policy, c.reward_name) == c.reward_per_user,
      }
    }

    // Close: after `end`, the owner recovers the unallocated budget and the
    // campaign NFT. The owner output must keep at least the state UTxO's ADA.
    Close -> {
      expect Campaign(c) = state

      // The owner receives the campaign NFT and the remaining budget.
      let remaining = quantity_of(
        self_input.output.value,
        c.reward_policy,
        c.reward_name,
      )
      let is_owner_output = fn(output: Output) {
        output.address.payment_credential == c.owner && quantity_of(
          output.value,
          c.nft_policy,
          c.nft_name,
        ) == 1 && quantity_of(output.value, c.reward_policy, c.reward_name) == remaining && lovelace_of(
          output.value,
        ) >= lovelace_of(self_input.output.value)
      }
      expect Some(_) = list.find(outputs, is_owner_output)

      and {
        authorization.is_authorized(c.owner, extra_signatories, withdrawals),
        is_entirely_after(validity_range, c.end - 1),
        quantity_of(self_input.output.value, c.nft_policy, c.nft_name) == 1,
        // Closing a campaign can never mint a receipt: the receipt policy's
        // campaign-input rule would otherwise allow it in the same tx.
        no_receipt_mints(mint, params.receipt_policy),
      }
    }

    // Unlock: after the lock deadline, the participant gets the principal back
    // and the receipt NFT is burned. The receipt must be in the position, the
    // mint field must burn exactly one, and no output may keep it.
    Unlock -> {
      expect Position(p) = state
      let user_hash = credential_hash(p.user)

      let is_user_output = fn(output: Output) {
        output.address.payment_credential == p.user && quantity_of(
          output.value,
          p.lock_policy,
          p.lock_name,
        ) >= p.lock_amount
      }
      expect Some(_) = list.find(outputs, is_user_output)

      and {
        authorization.is_authorized(p.user, extra_signatories, withdrawals),
        is_entirely_after(validity_range, p.unlock_at - 1),
        p.lock_amount > 0,
        params.receipt_policy != "",
        // The position holds the receipt, the transaction burns exactly one,
        // and no output keeps it.
        quantity_of(self_input.output.value, params.receipt_policy, user_hash) == 1,
        quantity_of(mint, params.receipt_policy, user_hash) == -1,
        only_receipt_for(mint, params.receipt_policy, user_hash),
        list.all(
          outputs,
          fn(output) {
            quantity_of(output.value, params.receipt_policy, user_hash) == 0
          },
        ),
        quantity_of(self_input.output.value, p.lock_policy, p.lock_name) >= p.lock_amount,
      }
    }
  }
}

// ---------------------------------------------------------------- helpers

/// Quantity of an asset in a value; an empty policy means lovelace.
/// True when the only asset minted under `policy` is `name` (other policies
/// are ignored). Used to bind a receipt mint or burn to one credential.
fn only_receipt_for(mint: Assets, policy: PolicyId, name: AssetName) -> Bool {
  list.all(flatten(mint), fn(entry) {
    let (asset_policy, asset_name, _) = entry
    asset_policy != policy || asset_name == name
  })
}

/// True when the transaction mints or burns nothing under `policy`.
fn no_receipt_mints(mint: Assets, policy: PolicyId) -> Bool {
  list.all(flatten(mint), fn(entry) {
    let (asset_policy, _, _) = entry
    asset_policy != policy
  })
}

fn quantity_of(value: Assets, policy: PolicyId, name: AssetName) -> Int {
  if policy == "" {
    assets.lovelace_of(value)
  } else {
    assets.quantity_of(value, policy, name)
  }
}

/// Decode a campaign state output; fails on a position or a missing datum.
fn decode_campaign(output: Output) -> CampaignDatum {
  expect InlineDatum(raw) = output.datum
  expect state: CampaignState = raw
  expect Campaign(c) = state
  c
}

/// Decode a position state output; fails on a campaign datum.
fn decode_position(output: Output) -> PositionDatum {
  expect InlineDatum(raw) = output.datum
  expect state: CampaignState = raw
  expect Position(p) = state
  p
}

/// Decode a ContractsLibrary vesting datum from an output.
fn decode_vesting(output: Output) -> VestingDatum {
  expect InlineDatum(raw) = output.datum
  expect v: VestingDatum = raw
  v
}

/// The hash that identifies a credential (key or script), used in `enrolled`.
fn credential_hash(credential: Credential) -> ByteArray {
  when credential is {
    VerificationKey(hash) -> hash
    Script(hash) -> hash
  }
}

/// The only position the campaign accepts for `user` (all fields copied).
fn expected_position(c: CampaignDatum, user: Credential) -> PositionDatum {
  PositionDatum {
    campaign_nft_policy: c.nft_policy,
    campaign_nft_name: c.nft_name,
    user,
    lock_policy: c.lock_policy,
    lock_name: c.lock_name,
    lock_amount: c.lock_amount,
    unlock_at: c.lock_until,
  }
}

/// The only vesting datum the campaign accepts: one asset, campaign schedule.
fn expected_vesting(c: CampaignDatum, user: Credential) -> VestingDatum {
  VestingDatum {
    beneficiary: user,
    locker: c.owner,
    vesting: [
      VestedAsset {
        policy: c.reward_policy,
        name: c.reward_name,
        total: c.reward_per_user,
      },
    ],
    start_time: c.vest_start,
    end_time: c.vest_end,
    recovery_time: c.vest_recovery,
  }
}

// ---------------------------------------------------------------- tests

const owner_key = #"11111111111111111111111111111111111111111111111111111111"

const user_key = #"22222222222222222222222222222222222222222222222222222222"

const other_key = #"33333333333333333333333333333333333333333333333333333333"

const nft_policy = #"44444444444444444444444444444444444444444444444444444444"

const nft_name = "CAMP"

const test_receipt_policy =
  #"88888888888888888888888888888888888888888888888888888888"

const reward_policy =
  #"55555555555555555555555555555555555555555555555555555555"

const reward_name = "TIDE"

const lock_policy = #"66666666666666666666666666666666666666666666666666666666"

const lock_name = "LOCK"

const campaign_script =
  #"77777777777777777777777777777777777777777777777777777777"

const vesting_script =
  #"88888888888888888888888888888888888888888888888888888888"

const now = 1_000_000

const budget = 1_000

const reward_per_user = 100

const lock_amount = 50

fn own_ref() -> OutputReference {
  OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000000",
    output_index: 0,
  }
}

fn params() -> CampaignParams {
  CampaignParams {
    settings_policy: test_settings_policy,
    settings_token_name: test_settings_token_name,
    vesting_script_hash: vesting_script,
    receipt_policy: test_receipt_policy,
  }
}

fn campaign_datum() -> CampaignDatum {
  CampaignDatum {
    owner: VerificationKey(owner_key),
    nft_policy,
    nft_name,
    reward_policy,
    reward_name,
    reward_per_user,
    budget,
    allocated: 0,
    participants: 0,
    lock_policy,
    lock_name,
    lock_amount,
    lock_until: now + 1_000,
    vest_start: now + 2_000,
    vest_end: now + 3_000,
    vest_recovery: now + 4_000,
    end: now + 1_000,
    enrolled: [],
  }
}

fn campaign_state_data(c: CampaignDatum) -> Data {
  let state: CampaignState = Campaign(c)
  let data: Data = state
  data
}

fn position_state_data(p: PositionDatum) -> Data {
  let state: CampaignState = Position(p)
  let data: Data = state
  data
}

fn vesting_data(v: VestingDatum) -> Data {
  let data: Data = v
  data
}

fn campaign_value(c: CampaignDatum) -> Assets {
  from_lovelace(2_000_000)
    |> add(c.nft_policy, c.nft_name, 1)
    |> add(c.reward_policy, c.reward_name, c.budget - c.allocated)
}

fn campaign_input_with(c: CampaignDatum) -> Input {
  Input {
    output_reference: own_ref(),
    output: Output {
      address: from_script(campaign_script),
      value: campaign_value(c),
      datum: InlineDatum(campaign_state_data(c)),
      reference_script: None,
    },
  }
}

fn campaign_output(c: CampaignDatum) -> Output {
  Output {
    address: from_script(campaign_script),
    value: campaign_value(c),
    datum: InlineDatum(campaign_state_data(c)),
    reference_script: None,
  }
}

fn position_output(p: PositionDatum) -> Output {
  Output {
    address: from_script(campaign_script),
    value: from_lovelace(1_500_000)
      |> add(p.lock_policy, p.lock_name, p.lock_amount)
      |> add(test_receipt_policy, credential_hash(p.user), 1),
    datum: InlineDatum(position_state_data(p)),
    reference_script: None,
  }
}

fn vesting_output(v: VestingDatum, c: CampaignDatum) -> Output {
  Output {
    address: from_script(vesting_script),
    value: from_lovelace(1_500_000)
      |> add(c.reward_policy, c.reward_name, c.reward_per_user),
    datum: InlineDatum(vesting_data(v)),
    reference_script: None,
  }
}

fn expected_position_for(c: CampaignDatum, user: Credential) -> PositionDatum {
  expected_position(c, user)
}

fn expected_vesting_for(c: CampaignDatum, user: Credential) -> VestingDatum {
  expected_vesting(c, user)
}

fn enroll_tx_with(c: CampaignDatum) -> Transaction {
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  Transaction {
    ..placeholder,
    inputs: [campaign_input_with(c)],
    outputs: [campaign_output(c2), position_output(p), vesting_output(v, c)],
    mint: from_lovelace(0)
      |> add(test_receipt_policy, user_key, 1),
    extra_signatories: [user_key],
    reference_inputs: [mock_settings_input(False)],
    validity_range: between(now, now + 100),
  }
}

fn run_enroll_with(c: CampaignDatum, tx: Transaction) -> Bool {
  validate(
    Some(campaign_state_data(c)),
    Enroll { user: VerificationKey(user_key) },
    own_ref(),
    tx,
    params(),
  )
}

fn run_enroll(tx: Transaction) -> Bool {
  run_enroll_with(campaign_datum(), tx)
}

fn close_tx_with(c: CampaignDatum) -> Transaction {
  let remaining = c.budget - c.allocated
  let owner_output = Output {
    address: from_verification_key(owner_key),
    value: from_lovelace(2_000_000)
      |> add(c.nft_policy, c.nft_name, 1)
      |> add(c.reward_policy, c.reward_name, remaining),
    datum: NoDatum,
    reference_script: None,
  }
  Transaction {
    ..placeholder,
    inputs: [campaign_input_with(c)],
    outputs: [owner_output],
    extra_signatories: [owner_key],
    validity_range: after(c.end),
  }
}

fn run_close_with(c: CampaignDatum, tx: Transaction) -> Bool {
  validate(Some(campaign_state_data(c)), Close, own_ref(), tx, params())
}

fn position_input(p: PositionDatum) -> Input {
  Input {
    output_reference: own_ref(),
    output: Output {
      address: from_script(campaign_script),
      value: from_lovelace(1_500_000)
        |> add(p.lock_policy, p.lock_name, p.lock_amount)
        |> add(test_receipt_policy, credential_hash(p.user), 1),
      datum: InlineDatum(position_state_data(p)),
      reference_script: None,
    },
  }
}

fn unlock_tx_with(p: PositionDatum) -> Transaction {
  let user_output = Output {
    address: from_verification_key(user_key),
    value: from_lovelace(1_500_000)
      |> add(p.lock_policy, p.lock_name, p.lock_amount),
    datum: NoDatum,
    reference_script: None,
  }
  Transaction {
    ..placeholder,
    inputs: [position_input(p)],
    outputs: [user_output],
    mint: from_lovelace(0)
      |> add(test_receipt_policy, credential_hash(p.user), -1),
    extra_signatories: [user_key],
    validity_range: after(p.unlock_at),
  }
}

fn run_unlock_with(p: PositionDatum, tx: Transaction) -> Bool {
  validate(Some(position_state_data(p)), Unlock, own_ref(), tx, params())
}

// ---- enroll: happy path and failures

test success_enroll() {
  run_enroll(enroll_tx_with(campaign_datum()))
}

test fail_enroll_paused() fail {
  run_enroll(
    Transaction {
      ..enroll_tx_with(campaign_datum()),
      reference_inputs: [mock_settings_input(True)],
    },
  )
}

test fail_enroll_without_user_signature() fail {
  run_enroll(
    Transaction { ..enroll_tx_with(campaign_datum()), extra_signatories: [] },
  )
}

test fail_enroll_after_end() fail {
  let c = campaign_datum()
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      validity_range: between(c.end, c.end + 100),
    },
  )
}

test fail_enroll_budget_exhausted() fail {
  let c = CampaignDatum { ..campaign_datum(), allocated: budget - 50 }
  run_enroll_with(c, enroll_tx_with(c))
}

test fail_enroll_wrong_lock_amount() fail {
  let c = campaign_datum()
  let p = expected_position_for(c, VerificationKey(user_key))
  let p_bad = PositionDatum { ..p, lock_amount: lock_amount - 1 }
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let v = expected_vesting_for(c, VerificationKey(user_key))
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [
        campaign_output(c2),
        position_output(p_bad),
        vesting_output(v, c),
      ],
    },
  )
}

test fail_enroll_wrong_vesting_beneficiary() fail {
  let c = campaign_datum()
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  let v_bad = VestingDatum { ..v, beneficiary: VerificationKey(owner_key) }
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [
        campaign_output(c2),
        position_output(p),
        vesting_output(v_bad, c),
      ],
    },
  )
}

test fail_enroll_with_position_datum() fail {
  let c = campaign_datum()
  let p = expected_position_for(c, VerificationKey(user_key))
  validate(
    Some(position_state_data(p)),
    Enroll { user: VerificationKey(user_key) },
    own_ref(),
    enroll_tx_with(c),
    params(),
  )
}

test fail_enroll_mints_other_receipt() fail {
  let c = campaign_datum()
  let tx = Transaction {
    ..enroll_tx_with(c),
    mint: from_lovelace(0)
      |> add(test_receipt_policy, user_key, 1)
      |> add(test_receipt_policy, other_key, 1),
  }
  run_enroll_with(c, tx)
}

// ---- close: happy path and failures

test fail_close_mints_receipt() fail {
  let c = campaign_datum()
  let tx = Transaction {
    ..close_tx_with(c),
    mint: from_lovelace(0)
      |> add(test_receipt_policy, user_key, 1),
  }
  run_close_with(c, tx)
}

test success_close() {
  run_close_with(campaign_datum(), close_tx_with(campaign_datum()))
}

test success_close_after_allocations() {
  let c = CampaignDatum { ..campaign_datum(), allocated: 300, participants: 3 }
  run_close_with(c, close_tx_with(c))
}

test fail_close_before_end() fail {
  let c = campaign_datum()
  run_close_with(
    c,
    Transaction { ..close_tx_with(c), validity_range: between(now, now + 100) },
  )
}

test fail_close_wrong_owner() fail {
  let c = campaign_datum()
  run_close_with(
    c,
    Transaction { ..close_tx_with(c), extra_signatories: [user_key] },
  )
}

// ---- unlock: happy path and failures

test success_unlock() {
  let p = expected_position_for(campaign_datum(), VerificationKey(user_key))
  run_unlock_with(p, unlock_tx_with(p))
}

test fail_unlock_before_time() fail {
  let p = expected_position_for(campaign_datum(), VerificationKey(user_key))
  run_unlock_with(
    p,
    Transaction { ..unlock_tx_with(p), validity_range: between(now, now + 100) },
  )
}

test fail_unlock_wrong_user() fail {
  let p = expected_position_for(campaign_datum(), VerificationKey(user_key))
  run_unlock_with(
    p,
    Transaction { ..unlock_tx_with(p), extra_signatories: [owner_key] },
  )
}

// ---- enroll: negative cases mapped to the threat model

// A fake campaign UTxO without the identity NFT cannot be spent as a campaign.
test fail_enroll_without_campaign_nft() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  let state_without_nft = Output {
    address: from_script(campaign_script),
    value: from_lovelace(2_000_000)
      |> add(c.reward_policy, c.reward_name, c.budget - c.allocated),
    datum: InlineDatum(campaign_state_data(c2)),
    reference_script: None,
  }
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [state_without_nft, position_output(p), vesting_output(v, c)],
    },
  )
}

// The state UTxO must hold exactly budget - allocated: no extra budget can be
// parked there to fake the accounting.
test fail_enroll_state_keeps_extra_reward() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  let state_with_extra = Output {
    address: from_script(campaign_script),
    value: campaign_value(c2)
      |> add(c.reward_policy, c.reward_name, 1),
    datum: InlineDatum(campaign_state_data(c2)),
    reference_script: None,
  }
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [state_with_extra, position_output(p), vesting_output(v, c)],
    },
  )
}

// Every enrollment creates exactly one vesting UTxO.
test fail_enroll_without_vesting_output() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [campaign_output(c2), position_output(p)],
    },
  )
}

// The participants counter cannot stay flat while a position is created.
test fail_enroll_does_not_increment_participants() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [campaign_output(c2), position_output(p), vesting_output(v, c)],
    },
  )
}

// A position cannot be opened for someone else.
test fail_enroll_position_for_another_user() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let p_other = PositionDatum { ..p, user: VerificationKey(owner_key) }
  let v = expected_vesting_for(c, VerificationKey(user_key))
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [
        campaign_output(c2),
        position_output(p_other),
        vesting_output(v, c),
      ],
    },
  )
}

// The unlock date of a position is fixed by the campaign, not by the caller.
test fail_enroll_position_wrong_unlock_at() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let p_early = PositionDatum { ..p, unlock_at: p.unlock_at - 1 }
  let v = expected_vesting_for(c, VerificationKey(user_key))
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [
        campaign_output(c2),
        position_output(p_early),
        vesting_output(v, c),
      ],
    },
  )
}

// A position must reference the campaign NFT that paid for it.
test fail_enroll_position_wrong_campaign_nft() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let p_wrong = PositionDatum { ..p, campaign_nft_policy: test_settings_policy }
  let v = expected_vesting_for(c, VerificationKey(user_key))
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [
        campaign_output(c2),
        position_output(p_wrong),
        vesting_output(v, c),
      ],
    },
  )
}

// The vesting UTxO must hold the full reward, not one unit less.
test fail_enroll_vesting_short_by_one() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  let v_short = Output {
    address: from_script(vesting_script),
    value: from_lovelace(1_500_000)
      |> add(c.reward_policy, c.reward_name, c.reward_per_user - 1),
    datum: InlineDatum(vesting_data(v)),
    reference_script: None,
  }
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [campaign_output(c2), position_output(p), v_short],
    },
  )
}

// A campaign cannot pay zero rewards: the datum invariant rejects it.
test fail_enroll_zero_reward() fail {
  let c = CampaignDatum { ..campaign_datum(), reward_per_user: 0 }
  run_enroll_with(c, enroll_tx_with(c))
}

// ---- close / unlock: negative cases

// Close must return the remaining budget, not the original one.
test fail_close_wrong_remaining() fail {
  let c = CampaignDatum { ..campaign_datum(), allocated: 300, participants: 3 }
  let owner_output = Output {
    address: from_verification_key(owner_key),
    value: from_lovelace(2_000_000)
      |> add(c.nft_policy, c.nft_name, 1)
      |> add(c.reward_policy, c.reward_name, c.budget),
    datum: NoDatum,
    reference_script: None,
  }
  run_close_with(c, Transaction { ..close_tx_with(c), outputs: [owner_output] })
}

// Unlock returns the whole principal, not part of it.
test fail_unlock_partial_principal() fail {
  let p = expected_position_for(campaign_datum(), VerificationKey(user_key))
  let short = Output {
    address: from_verification_key(user_key),
    value: from_lovelace(1_500_000)
      |> add(p.lock_policy, p.lock_name, p.lock_amount - 1),
    datum: NoDatum,
    reference_script: None,
  }
  run_unlock_with(p, Transaction { ..unlock_tx_with(p), outputs: [short] })
}

// Unlock returns the locked asset, not a different token.
test fail_unlock_wrong_asset() fail {
  let p = expected_position_for(campaign_datum(), VerificationKey(user_key))
  let wrong = Output {
    address: from_verification_key(user_key),
    value: from_lovelace(1_500_000)
      |> add(reward_policy, reward_name, p.lock_amount),
    datum: NoDatum,
    reference_script: None,
  }
  run_unlock_with(p, Transaction { ..unlock_tx_with(p), outputs: [wrong] })
}

// ---- config immutability, output uniqueness and Settings binding

// The campaign configuration cannot change during enrollment: only the
// allocated/participants counters advance.
test fail_enroll_changes_reward_per_user() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    reward_per_user: c.reward_per_user + 1,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [campaign_output(c2), position_output(p), vesting_output(v, c)],
    },
  )
}

// Exactly one position output per enrollment.
test fail_enroll_two_positions() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [
        campaign_output(c2),
        position_output(p),
        position_output(p),
        vesting_output(v, c),
      ],
    },
  )
}

// Exactly one vesting output per enrollment.
test fail_enroll_two_vesting_outputs() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [
        campaign_output(c2),
        position_output(p),
        vesting_output(v, c),
        vesting_output(v, c),
      ],
    },
  )
}

// The campaign cannot read a spoofed Settings UTxO: the reference input is
// required to decode `pause_protocol`.
test fail_enroll_without_settings_reference() fail {
  run_enroll(
    Transaction { ..enroll_tx_with(campaign_datum()), reference_inputs: [] },
  )
}

// The campaign state cannot hold two copies of the campaign NFT.
test fail_enroll_duplicate_campaign_nft() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  let state_two_nfts = Output {
    address: from_script(campaign_script),
    value: campaign_value(c2)
      |> add(c.nft_policy, c.nft_name, 1),
    datum: InlineDatum(campaign_state_data(c2)),
    reference_script: None,
  }
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [state_two_nfts, position_output(p), vesting_output(v, c)],
    },
  )
}

// ---- ADA conservation

// An enrollment cannot route the campaign state's ADA to the caller: the new
// state must keep at least the lovelace the old one had.
test fail_enroll_drains_campaign_ada() fail {
  let c = campaign_datum()
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  let state_less_ada = Output {
    address: from_script(campaign_script),
    value: from_lovelace(1_500_000)
      |> add(c.nft_policy, c.nft_name, 1)
      |> add(
          c.reward_policy,
          c.reward_name,
          c.budget - ( c.allocated + c.reward_per_user ),
        ),
    datum: InlineDatum(campaign_state_data(c2)),
    reference_script: None,
  }
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [state_less_ada, position_output(p), vesting_output(v, c)],
    },
  )
}

// Closing cannot leave the campaign's ADA behind in a smaller owner output.
test fail_close_drains_campaign_ada() fail {
  let c = CampaignDatum { ..campaign_datum(), allocated: 300, participants: 3 }
  let owner_output = Output {
    address: from_verification_key(owner_key),
    value: from_lovelace(1_500_000)
      |> add(c.nft_policy, c.nft_name, 1)
      |> add(c.reward_policy, c.reward_name, c.budget - c.allocated),
    datum: NoDatum,
    reference_script: None,
  }
  run_close_with(c, Transaction { ..close_tx_with(c), outputs: [owner_output] })
}

// ---- uniqueness per credential

// A credential already in the campaign cannot enroll again, even with a valid
// transaction shape.
test fail_enroll_same_user_twice() fail {
  let c = CampaignDatum { ..campaign_datum(), enrolled: [user_key] }
  run_enroll_with(c, enroll_tx_with(c))
}

// A different credential is accepted on a campaign that already has enrollments.
test success_enroll_second_credential() {
  let c = CampaignDatum { ..campaign_datum(), enrolled: [owner_key] }
  run_enroll_with(c, enroll_tx_with(c))
}


// ---- receipt NFT: the position must carry it, and Unlock must burn it

// A position without the receipt is not a valid enrollment.
test fail_enroll_without_receipt() fail {
  let c = campaign_datum()
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let position_without_receipt = Output {
    address: from_script(campaign_script),
    value: from_lovelace(1_500_000)
      |> add(p.lock_policy, p.lock_name, p.lock_amount),
    datum: InlineDatum(position_state_data(p)),
    reference_script: None,
  }
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [campaign_output(c2), position_without_receipt, vesting_output(v, c)],
    },
  )
}

// The receipt must be under the campaign's receipt policy.
test fail_enroll_receipt_wrong_policy() fail {
  let c = campaign_datum()
  let p = expected_position_for(c, VerificationKey(user_key))
  let v = expected_vesting_for(c, VerificationKey(user_key))
  let c2 = CampaignDatum {
    ..c,
    allocated: c.allocated + c.reward_per_user,
    participants: c.participants + 1,
    enrolled: list.push(c.enrolled, user_key),
  }
  let position_wrong_receipt = Output {
    address: from_script(campaign_script),
    value: from_lovelace(1_500_000)
      |> add(p.lock_policy, p.lock_name, p.lock_amount)
      |> add(reward_policy, user_key, 1),
    datum: InlineDatum(position_state_data(p)),
    reference_script: None,
  }
  run_enroll(
    Transaction {
      ..enroll_tx_with(c),
      outputs: [campaign_output(c2), position_wrong_receipt, vesting_output(v, c)],
    },
  )
}

// Unlock must burn exactly one receipt.
test fail_unlock_without_receipt_burn() fail {
  let p = expected_position_for(campaign_datum(), VerificationKey(user_key))
  run_unlock_with(
    p,
    Transaction { ..unlock_tx_with(p), mint: from_lovelace(0) },
  )
}

// The receipt must be in the position input, not somewhere else.
test fail_unlock_receipt_not_in_input() fail {
  let p = expected_position_for(campaign_datum(), VerificationKey(user_key))
  let input_without_receipt = Input {
    output_reference: own_ref(),
    output: Output {
      address: from_script(campaign_script),
      value: from_lovelace(1_500_000)
        |> add(p.lock_policy, p.lock_name, p.lock_amount),
      datum: InlineDatum(position_state_data(p)),
      reference_script: None,
    },
  }
  run_unlock_with(
    p,
    Transaction { ..unlock_tx_with(p), inputs: [input_without_receipt] },
  )
}

// Burning another asset name does not satisfy the receipt burn.
test fail_unlock_wrong_receipt_asset() fail {
  let p = expected_position_for(campaign_datum(), VerificationKey(user_key))
  run_unlock_with(
    p,
    Transaction {
      ..unlock_tx_with(p),
      mint: from_lovelace(0)
        |> add(test_receipt_policy, owner_key, -1),
    },
  )
}
