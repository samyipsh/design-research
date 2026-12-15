# 06 Rates, Quantities and Rounding

~6 min. A two-place decimal column can hold 12.99 exactly yet turn a 2.75% fee into 3%. The fee multiplier is 0.0275, which rounds to 0.03 at that scale.

## Choose a scale for each field

| Field | Example | What sets the increment |
|---|---|---|
| Posted amount | 12.99 SGD | Currency and operation |
| Quantity | 0.4213 shares | Instrument or trading rules |
| Rate | 2.75% fee | Fee schedule or quoting convention |

The fields can share a storage type. With scaled integers, keep the amount scale on the currency row, the quantity scale on the instrument and the rate scale with the rate definition. Validate each increment separately.

Check the units before multiplying. Quantity times unit price gives an amount. Exchange rates also compose when the units cancel. Multiply B per A by C per B to get C per A. Even when both inputs fit their columns, the product can need more places. A fee of 1% on 1.23 gives 0.0123 before rounding.

## What fits in a basis point?

One basis point is 0.01%, or 0.0001 as a multiplier.

| Rate | Multiplier | Basis points | Integer at a step of 10⁻⁸ |
|---|---|---|---|
| 1% | 0.01 | 100 | `1_000_000` |
| 0.01% | 0.0001 | 1 | `10_000` |
| 0.001% | 0.00001 | **0.1** | `1_000` |
| 2.75% | 0.0275 | 275 | `2_750_000` |

An integer count of basis points cannot hold 0.001%. Tenths of a basis point would suffice for these rates. The finer step of 10⁻⁸ illustrates the range trade-off. Each tick is 0.000001%, and a signed 64-bit integer then covers multipliers from −92,233,720,368.54775808 to +92,233,720,368.54775807. Check both the smallest increment and the largest intermediate value.

## Prices and quantities in payment APIs

| Platform | What the documentation and schemas show |
|---|---|
| [Stripe Charge](https://docs.stripe.com/api/charges/object) and [Price](https://docs.stripe.com/api/prices/object) | `amount` is an integer in minor units. A price can use integer `unit_amount` or a `unit_amount_decimal` string with up to 12 places **in minor units**. Where a cent is the minor unit, $0.001 per item becomes `"0.1"`. |
| [Square order schema](https://raw.githubusercontent.com/square/connect-api-specification/master/api.json) | Order money fields reference `Money` with an `int64` amount. A separate `quantity` string of up to 12 characters allows fractions. Dividing the total by quantity gives an implied price. The inspected schema has no separate sub-cent price field. |
| [Shopify GraphQL](https://shopify.dev/docs/api/admin-graphql/latest/scalars/Decimal) and [money field](https://shopify.dev/docs/api/app-home/latest/web-components/forms/money-field) | The `Decimal` scalar serialises arbitrary-precision decimals as strings. The component can accept fractions for zero-decimal currencies. Shopify advises validating currency precision and doing critical calculations server-side with decimals or integer cents. Storage precision remains unverified. |

See [[04 What Payment Platforms Chose]] for the five-platform comparison.

## Specify the rounding policy

### Which mode

[Java](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/RoundingMode.html) offers `UP`, `DOWN`, `CEILING`, `FLOOR`, `HALF_UP`, `HALF_DOWN`, `HALF_EVEN` and `UNNECESSARY`. Use `UNNECESSARY` to require exactness. It throws if rounding is needed.

| Context | Where an exact tie goes | Example |
|---|---|---|
| [Python `decimal`](https://docs.python.org/3/library/decimal.html), default measured on CPython 3.12 | Even neighbour | 2.5 → 2 at integer precision |
| [PostgreSQL](https://www.postgresql.org/docs/current/datatype-numeric.html) `numeric` | Away from zero | −2.5 → −3 |
| PostgreSQL `real` or `double precision` | Even neighbour on most machines | −2.5 → −2 in the documented example |
| [MySQL 8.4](https://dev.mysql.com/doc/refman/8.4/en/precision-math-rounding.html) `ROUND` on exact values | Away from zero | `ROUND(2.5)` → 3 |
| MySQL `ROUND` on approximate values | C library decides, often to even | `ROUND(25E-1)` → 2 in the documented example |
| MySQL insertion into `DECIMAL` | Away from zero for either input type | 2.5 → 3 at scale zero |

Half-even chooses the neighbour with an even last digit. Its effect across many ties depends on the data. At integer precision, 1.5, 3.5 and 5.5 all round up.

### At which step

A finite decimal context can round a result that exceeds its precision or exponent limits. An exact result that fits needs no rounding.

**Measured on CPython 3.12** with 28 significant digits and half-even rounding, `(Decimal(1) / 3) * 3 == 1` was false and `(Decimal(2) / 3) * 3 == 2` was true. Multiplying each rounded quotient by three explains the difference.

| Division | Product before applying the context again | Result at 28 digits |
|---|---|---|
| 1 ÷ 3 | `0.9999999999999999999999999999` | Unchanged, below 1 |
| 2 ÷ 3 | `2.0000000000000000000000000001` | Rounds to 2 |

Specify each required rounding step, including intermediate ones. Carry enough precision between them and test the final posting against the original amount.

### Where the remainder goes

Split 100.00 equally three ways. Each share is 3,333⅓ cents. Three postings of 33.33 total 99.99, leaving **one cent**. With integers or decimals, subtract the posted sum from the original total to recover it.

| Policy | Postings | What determines the recipient |
|---|---|---|
| Separate posting | 33.33 × 3 plus 0.01 | A named rounding account or the party designated by agreement |
| Largest remainder | 33.34, 33.33, 33.33 | Round down, then assign spare cents in descending order of the fractions left over. All three fractions tie here, so use a stable order. |
| Fixed line | 33.33, 33.33, 33.34 | A rule assigning the difference to the last line |

All three balance against −100.00. [Change the tie-break in the odd-cent companion](the-odd-cent.html) and watch the recipient change while the total stays fixed.

[[_ Recording Money Hub]] · [[Recording Money Source Ledger]]
