use aiken/collection/dict
use aiken/interval.{Interval, IntervalBound, NegativeInfinity, PositiveInfinity}
use cardano/address.{Address}
use cardano/assets.{Assets, zero}
use cardano/transaction.{Datum, Input, Output, OutputReference, Transaction, TransactionId}

// Test fixtures for Aiken validators on stdlib v4 / Plutus V3.
//
// Why not `mocktail`? The `sidan-lab/vodka` release (0.1.23) still imports
// `cardano/assets.{Value}`, which stdlib v4 removed (it is `Assets` now), so it
// does not compile on the cardano-init scaffold. These helpers cover the common
// case with no third-party dependency.
//
// Pattern: start from `empty_tx()` and add only the parts the test needs.
// Anything not added is a deliberate default, which keeps each test readable.

/// Validity range with no bounds, like a transaction that sets none.
pub fn all_time() -> Interval {
  Interval {
    lower_bound: IntervalBound { bound_type: NegativeInfinity, is_inclusive: False },
    upper_bound: IntervalBound { bound_type: PositiveInfinity, is_inclusive: False },
  }
}

/// A transaction with every list empty and zero value.
pub fn empty_tx() -> Transaction {
  Transaction {
    inputs: [],
    reference_inputs: [],
    outputs: [],
    fee: 0,
    mint: zero,
    certificates: [],
    withdrawals: [],
    validity_range: all_time(),
    extra_signatories: [],
    redeemers: [],
    datums: dict.empty,
    id: #"0000000000000000000000000000000000000000000000000000000000000000",
    votes: [],
    proposal_procedures: [],
    current_treasury_amount: None,
    treasury_donation: None,
  }
}

pub fn input(tx_id: TransactionId, index: Int, output: Output) -> Input {
  Input {
    output_reference: OutputReference { transaction_id: tx_id, output_index: index },
    output,
  }
}

pub fn output(address: Address, value: Assets, datum: Datum) -> Output {
  Output { address, value, datum, reference_script: None }
}

pub fn with_inputs(self: Transaction, inputs: List<Input>) -> Transaction {
  Transaction { ..self, inputs }
}

pub fn with_reference_inputs(self: Transaction, inputs: List<Input>) -> Transaction {
  Transaction { ..self, reference_inputs: inputs }
}

pub fn with_outputs(self: Transaction, outputs: List<Output>) -> Transaction {
  Transaction { ..self, outputs }
}

pub fn with_signers(self: Transaction, signers: List<ByteArray>) -> Transaction {
  Transaction { ..self, extra_signatories: signers }
}

pub fn with_validity(self: Transaction, range: Interval) -> Transaction {
  Transaction { ..self, validity_range: range }
}

pub fn with_mint(self: Transaction, mint: Assets) -> Transaction {
  Transaction { ..self, mint }
}
