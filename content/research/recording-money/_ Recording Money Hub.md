# Recording Money Hub

How should a system of record store a monetary amount? Start with the balance check. Decide which values must add to zero, in what unit, and where that addition runs.

Research snapshot **2026-12-14** (Asia/Singapore). The [[Recording Money Source Ledger]] records versions, source dates, local measurements and open questions.

## The short answer

For an internal, single-currency ledger on SQLite or PostgreSQL with balances checked in SQL, **I would store posted amounts as signed integers** in a fixed unit. Keep the scale on the currency row and protect it against changes that would reinterpret old postings. Give quantities and rates their own increments. Post any unallocated rounding difference to a named account.

That choice assumes both the amounts and their running sums fit. On SQLite 3.54.1, adding one to the largest signed 64-bit integer produced a `real` with `+` and raised `integer overflow` with `sum()`. On PostgreSQL, [`numeric`](https://www.postgresql.org/docs/current/datatype-numeric.html) also supports exact decimal addition in SQL. Revisit [[02 The Five Representations]] when the range, currencies or external interfaces change.

## What can change the decision?

### Who sets the unit?

[SIX List One](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml), published 2026-09-17 by the [ISO 4217 Maintenance Agency](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html), gives these minor-unit entries for 178 distinct codes.

| Digits | 0 | 2 | 3 | 4 | N.A. |
|---|---|---|---|---|---|
| Codes | 17 | 139 | 7 | 2 (CLF and UYW) | 13 |

Check the provider and operation as well. [Stripe](https://docs.stripe.com/currencies) documents special rules for ISK and UGX and different constraints on HUF and TWD payouts. Actual Budget documents a fixed ×100 convention and [reported a bug](https://actualbudget.org/docs/releases/) saving or displaying zero-decimal amounts. Its current storage policy remains unverified.

| Amount format in the five interfaces surveyed | Example for a two-decimal currency |
|---|---|
| Stripe, Adyen and Square use integer minor units | `1099` |
| PayPal and Shopify use decimal strings in major units | `"10.99"` |

If a receiver accepts `1099` as major units instead of cents, it records 100 times the intended amount. Validate the unit at the boundary.

### Will the value survive the calculation?

A scaled integer represents in-range multiples of its step exactly. [Cowlishaw's FAQ](https://speleotrove.com/decimal/decifaq1.html) explains the cost of carrying the scale separately. A schema or money type can enforce it, but calculations may need a finer step than either operand. Multiplying 1.23 by 0.01 gives 0.0123.

The decimal inputs `0.10, 0.20, 0.30, -0.60` sum to zero. Their binary64 approximations sum exactly to 2⁻⁵⁵. **Measured on SQLite 3.54.1**, `sum()` returned that value (about `2.78e-17`), while inline `+` introduced further rounding (about `1.11e-16`).

Check the database type and the value the application reads. [SQLite](https://www.sqlite.org/datatype3.html) gives `DECIMAL(10,2)` NUMERIC affinity in ordinary tables. Values can be integers, reals or text. [STRICT](https://www.sqlite.org/stricttables.html) rejects that declaration. PostgreSQL [`money`](https://www.postgresql.org/docs/current/datatype-money.html) uses `lc_monetary` for fractional precision. [SQL Server](https://learn.microsoft.com/en-us/sql/t-sql/data-types/money-and-smallmoney-transact-sql) warns against calculations with `money`. [Odoo](https://raw.githubusercontent.com/odoo/odoo/18.0/odoo/fields.py) pairs a `numeric` column with a float field, and [Frappe's MariaDB driver configuration](https://raw.githubusercontent.com/frappe/frappe/develop/frappe/database/mariadb/database.py) converts `decimal(21,9)` currency values to Python floats.

### What counts as equal?

In [Java `BigDecimal`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigDecimal.html), `2.50` and `2.5` compare equal under `compareTo` but differ under `equals` because their scales differ. Decide which rule your application keys need. Check the database's own comparison rules for unique indexes.

### Who gets the odd cent?

A third of a cent is exactly 1/300 of a dollar. Dividing a rational by a nonzero rational always yields a rational. [GnuCash's](https://raw.githubusercontent.com/Gnucash/gnucash/stable/libgnucash/engine/gnc-numeric.h) two signed 64-bit integers limit which results fit, and a split [needs an account](https://raw.githubusercontent.com/Gnucash/gnucash/stable/libgnucash/engine/Split.h) to supply its unit. [ledger](https://raw.githubusercontent.com/ledger/ledger/master/src/amount.cc) pairs a GMP rational with a separate display precision. [hledger](https://raw.githubusercontent.com/simonmichael/hledger/master/hledger/hledger.m4.md) rounds division and uses local precisions for balancing. [Beancount](https://beancount.github.io/docs/precision_tolerances/) infers balancing tolerances from written amounts.

If postings must be in cents, settle the residual explicitly. Splitting 100.00 three ways gives 33.33 each and leaves 0.01 to allocate or post separately.

## Reading route

1. [[01 What an Amount Has To Survive]] covers range, arithmetic, comparison, division and export.
2. [[02 The Five Representations]] compares binary float, scaled integer, fixed-width decimal, arbitrary-precision decimal and rational.
3. [[03 What Your Database Actually Gives You]] examines storage, conversion and SQL arithmetic.
4. [[04 What Payment Platforms Chose]] compares charge, price and payout fields.
5. [[05 What Accounting Systems Chose]] traces amounts through eight systems.
6. [[06 Rates, Quantities and Rounding]] works through fee scales, rounding modes and residuals.

### Visual companions

- [Money representations](money-representations.html) lets you try an amount, inspect the stored double and test division followed by multiplication.
- [The odd cent](the-odd-cent.html) lets you assign a split's residual. [Compare the five representations](the-odd-cent.html#comparison) for that same split.

## How the notes label things

**Measured** means a local run with the environment named. Vendor documentation reports what the vendor specifies. Interpretation explains an implication, tips recommend a choice, and warnings flag a risk or a gap.

The [[Recording Money Source Ledger]] reviews 17 claims and separates the available evidence from three unread standards. Currency counts come from SIX data, message limits from redistributed schemas and the IEEE conformance claim from [General Decimal Arithmetic](https://speleotrove.com/decimal/).
