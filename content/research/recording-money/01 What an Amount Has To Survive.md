# 01 What an Amount Has To Survive

~6 min. A ledger records `0.10`, `0.20`, `0.30` and `-0.60`. Can it prove those postings balance? Follow an amount through seven tests, from the first write to the next migration.

## 1. Hold the value you were given

Try recording `1234.56` dollars, then a tenth of a cent. A fixed-point column with two decimal places can hold the first if it has room for four whole digits. The second needs three fractional digits.

**What happens when the input doesn't fit?** Reject it if the posting must preserve the original value. Where rounding is allowed, specify the increment, the rounding rule and when to apply it.

## 2. Add up exactly, where the adding happens

In a single-currency double-entry transaction, the signed postings must sum to zero. With one posting per row in a common unit and an exact aggregate, `GROUP BY transaction_id HAVING SUM(amount) <> 0` finds imbalances when the query runs. To prevent an unbalanced write, check the complete transaction before accepting it.

In [[Recording Money Source Ledger|local tests]] on SQLite 3.54.1 via Python 3.12 `sqlite3`, decimal strings preserved the digits, but the built-in `SUM()` returned `2.7755575615628914e-17` as a `real`. Summing integer minor units returned integer zero.

[SQLite documents a decimal extension](https://www.sqlite.org/floatingpoint.html). The tested binding lacked `decimal_sum`. If the database can't sum your column exactly, check the balance with exact arithmetic in the application. See [[03 What Your Database Actually Gives You]].

## 3. Have enough range, at the precision you chose

A signed 64-bit integer tops out at `2⁶³ − 1`, or `9,223,372,036,854,775,807`. Divide that by `10ˢ` for a scale of `s` decimal places. Each extra place cuts the maximum amount by a factor of ten.

| Decimal places | Smallest step in major units | Largest whole amount |
|---:|---:|---:|
| 2 | 0.01 | 92,233,720,368,547,758 |
| 4 | 0.0001 | 922,337,203,685,477 |
| 8 | 0.00000001 | 92,233,720,368 |
| 18 | 0.000000000000000001 | 9 |

At 18 places the exact ceiling is `9.223372036854775807`. [Compare the four ceilings](int64-headroom.html) against the largest posting, balance and intermediate sum you expect. A running total can overflow even if the final balance is zero.

## 4. Cope with currencies that disagree about "a cent"

Within range, a two-place column holds whole yen and any multiple of `0.01`. It can't preserve finer increments. The SIX currency list includes codes with three and four minor-unit digits, as well as entries marked `N.A.`.

Keep the reference digits with the currency. At a payment API, also check how to encode the amount and which increments each operation accepts. A processor can accept a charge in hundredths and require a payout in whole units of the same currency.

## 5. Compare, sort and index correctly

Try a threshold query, a sort and an indexed range scan in the store. In the same SQLite tests, `ORDER BY` on text returned `10.00, 100.00, 9.00`. A text value of `'0.10'` matched `'0.10'` but failed `v = 0.1`.

Conversion can also change which side of a threshold an amount lands on. Rounded to the nearest binary64 value, `100.000000000000001` becomes `100.0`, so `amount > 100` misses it.

## 6. Divide, and make the remainder somebody's problem

Split one cent three ways. Each share is `1/300` of a dollar, exact as a fraction but impossible to write as a finite decimal or binary fraction. If payouts must be whole cents, each share gets zero cents with one cent left. Decide who gets it, carry it forward or reject the split.

Integer division can discard the remainder unless you check it. Python's `decimal` can flag or trap an inexact result. Java's exact `BigDecimal.divide` throws for a non-terminating quotient. A rational can keep the fraction until you need a payable amount, provided its numerator and denominator fit.

**Multiplying back can hide rounding.** In local tests on CPython 3.12 with `decimal` at its default 28 significant digits and half-even rounding, `(1 ÷ 3) × 3` returned `0.9999999999999999999999999999` while `(2 ÷ 3) × 3` returned two. Multiplying the rounded two-thirds by three gives `2.0000000000000000000000000001` before the context rounds that product to two. [Try both divisions](money-representations.html).

## 7. Export, import and migrate without reinterpretation

Include the currency or commodity and enough information to recover the value. A decimal literal can carry the scale, a fraction can travel as two integers, and an interface can define the scale for every row.

If only application code says `4299` means `42.99`, the next system has to guess. [Actual Budget's API](https://actualbudget.org/docs/api/reference/) spells out its convention. Multiply by 100 for every currency, so ¥1,500 travels as `150000`. A documented scale still can't recover digits lost during input.

Run these tests separately for posted amounts, unit prices, exchange rates and quantities. See [[06 Rates, Quantities and Rounding]].

Continue to [[02 The Five Representations]].
