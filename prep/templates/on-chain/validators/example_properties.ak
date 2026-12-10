use aiken/fuzz
use cardano/fuzz as cfuzz
use cardano/address.{Address, from_verification_key}
use cardano/assets.{Assets, from_lovelace, is_zero, merge, negate}
use cardano/transaction.{NoDatum}
use fixtures/mock.{empty_tx, input, output, with_inputs, with_outputs, with_signers}

// Examples of the two testing styles that catch most eUTxO bugs:
//   1. property tests over generated values (aiken/fuzz, cardano/fuzz)
//   2. explicit transaction fixtures for one validation branch each
//
// Keep one happy-path test and one `fail` test per condition of every
// validator. When a condition is added, add its failure test in the same PR.

// --- Property tests -------------------------------------------------------

test prop_value_negation_is_inverse(value via cfuzz.assets(from_lovelace(1))) {
  is_zero(merge(value, negate(value)))
}

test prop_tx_preserves_its_parts(i via cfuzz.input()) {
  let tx = empty_tx() |> with_inputs([i]) |> with_outputs([i.output])
  tx.inputs == [i] && tx.outputs == [i.output]
}

test prop_input_index_roundtrip(index via fuzz.int()) {
  let o = output(address(), lovelace(), NoDatum)
  input(tx_id(), index, o).output_reference.output_index == index
}

// --- Fixtures -------------------------------------------------------------

test fixture_signers_are_kept(signer via cfuzz.verification_key_hash()) {
  let tx = empty_tx() |> with_signers([signer])
  tx.extra_signatories == [signer]
}

fn tx_id() -> ByteArray {
  #"1111111111111111111111111111111111111111111111111111111111111111"
}

fn address() -> Address {
  from_verification_key(#"00112233445566778899aabbccddeeff00112233445566778899aabb")
}

fn lovelace() -> Assets {
  from_lovelace(2_000_000)
}
