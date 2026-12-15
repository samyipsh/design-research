# 05 What Accounting Systems Chose

~7 min. Suppose two entries of `0.04` are already on the books. Round each to one decimal place for a report and both read `0.0`. Add them first and the total of `0.08` reads `0.1`. Every stored digit can be correct while the printed column fails to add up.

To understand that discrepancy, follow an amount through calculation, posting, balancing and display. Each step can use a different precision. In particular, the smallest amount a journal can record and the smallest discrepancy it will flag are separate decisions.

## How eight systems handle an amount

| System | How it represents an amount | Where precision enters |
|---|---|---|
| GnuCash | A pair of signed 64-bit integers | The account supplies the unit for rounding a split. |
| ledger | A GMP rational with a 16-bit display precision | Rendering converts the fraction to decimal. |
| hledger | A decimal with an unbounded integer coefficient | Division can round at 255 fractional places. Display has its own precision. |
| Beancount | Python `Decimal` | Arithmetic defaults to 28 significant digits. Written digits inform balancing. |
| Firefly III | SQL `decimal(32,12)` read as a PHP string | The column reserves 12 fractional places. BCMath handles arithmetic. |
| Actual Budget | SQLite `INTEGER` and an integer-valued JavaScript `number` | The published API implies two places for every currency. |
| Odoo 18 | PostgreSQL `numeric` and a Python `float` | A currency sets a rounding factor. The rounding helper corrects for floating-point error. |
| Frappe | MariaDB `decimal(21,9)` read as a Python `float` | The driver converts the value before application arithmetic. |

The [[Recording Money Source Ledger]] identifies the source files and manuals behind the table. Branch links can change. The versions described here were read on 2026-12-14.

## Two ways to keep a fraction

Both GnuCash and ledger can represent one third exactly. To see what that buys, ask whether the next fraction fits and when the system must turn it into a whole number of accounting units.

### GnuCash needs the account first

A [`gnc_numeric`](https://raw.githubusercontent.com/Gnucash/gnucash/stable/libgnucash/engine/gnc-numeric.h) has a numerator and denominator, stored in SQL columns with the suffixes `_num` and `_denom`. GnuCash's [numeric documentation](https://code.gnucash.org/docs/STABLE/group__Numeric.html) describes exact addition and multiplication of fractions such as twelfths when the result fits. A bounded pair of integers can still run out of room.

For example, `1 / (2⁶³ − 1)` fits. Halving it requires the reduced denominator `2 × (2⁶³ − 1)`, which exceeds the positive signed 64-bit limit. The arithmetic interface calls for an explicit rounding policy.

A separate limit applies to the [commodity fraction](https://raw.githubusercontent.com/Gnucash/gnucash/stable/libgnucash/engine/gnc-commodity.h). Its power-of-ten denominator is capped at 10⁹, even though 10¹⁰ fits in the numeric type. A [split](https://raw.githubusercontent.com/Gnucash/gnucash/stable/libgnucash/engine/Split.h) must belong to an account before its amount can be set. The account supplies the smallest commodity unit (SCU) to round to. For an account that records hundredths, a third can survive the calculation exactly but cannot be posted as a whole number of those units. Rounding enters as soon as the split amount is set.

### ledger carries display precision separately

In ledger's [implementation](https://raw.githubusercontent.com/ledger/ledger/master/src/amount.cc), the value is an arbitrary-precision GMP rational, `mpq_t`. The [amount type](https://raw.githubusercontent.com/ledger/ledger/master/src/amount.h) also carries a precision tag. Its [manual](https://raw.githubusercontent.com/ledger/ledger/master/doc/ledger3.texi) illustrates a written `1000.00` as `100000/100`. Reducing that fraction to `1000/1` would leave the value unchanged and lose the visible clue that the writer supplied two decimal places. The example shows why reading the denominator alone is an unreliable way to decide how to print a result after arithmetic.

The manual describes postponing decimal rendering until output and documents accommodation postings for rounding differences. Changing `--decimal-places` affects display only.

## What a decimal limit counts

A significant-digit limit follows the number as the decimal point moves. A scale limit counts places after the point. A database declaration can impose both.

**How many significant digits does an operation keep?** Beancount 3.2.3 uses Python's [`decimal.Decimal`](https://docs.python.org/3/library/decimal.html) directly. The default arithmetic context counts significant digits on both sides of the point. As the integer part grows, fewer of the 28 digits remain available for the fraction.

**Measured** in CPython 3.12 with precision 28 and half-even rounding. These expressions exercise the Python decimal context directly.

| Expression | Result | What happens on multiplication |
|---|---|---|
| `(Decimal(1) / 3) * 3 == 1` | `False` | The product has 28 nines after the point. It fits the context exactly. |
| `(Decimal(2) / 3) * 3 == 2` | `True` | The last digit of the quotient rounds up. The product rounds again, this time to 2. |

**How far can the fraction extend?** hledger's [`Quantity`](https://raw.githubusercontent.com/simonmichael/hledger/master/hledger-lib/Hledger/Data/Types.hs) uses [`Data.Decimal`](https://hackage.haskell.org/package/Decimal/docs/Data-Decimal.html). Its representation is a scaled integer. The coefficient is unbounded, while the number of fractional places is a `Word8`, an unsigned eight-bit integer. That caps the power-of-ten scale at 255 places. The [manual](https://raw.githubusercontent.com/simonmichael/hledger/master/hledger/hledger.m4.md) describes exact addition, subtraction and multiplication within that limit and gives a division error below 10⁻²⁵⁰ for repeating quotients.

Even that small error can survive multiplication. One third rounded to 255 places has 255 threes after the point. Multiply by three and the 255 nines give exactly 1 − 10⁻²⁵⁵. Whether that difference affects a balance depends on the balancing rule.

**How many places fit in the column?** Firefly III's [2016 migration](https://raw.githubusercontent.com/firefly-iii/firefly-iii/main/database/migrations/2016_06_16_000002_create_main_tables.php) declares `amount` with 32 total digits and 12 fractional places. The [transaction model](https://raw.githubusercontent.com/firefly-iii/firefly-iii/main/app/Models/Transaction.php) casts it to a string for BCMath. The column alone reveals neither how many digits a person typed nor the precision used for division. The sources checked give no reason for choosing `(32,12)`.

## Where binary floating point enters

### Actual Budget counts integers in a double

Actual's [SQLite schema](https://raw.githubusercontent.com/actualbudget/actual/master/packages/loot-core/src/server/sql/init.sql) declares `amount INTEGER`. Its [API reference](https://actualbudget.org/docs/api/reference/) specifies the value times 100 for any currency, so ¥1,500 becomes `150000`.

In JavaScript, [`IntegerAmount`](https://raw.githubusercontent.com/actualbudget/actual/master/packages/loot-core/src/shared/util.ts) uses a binary double constrained to integer values. The code sets `MAX_SAFE_NUMBER` to 2⁵¹ − 1. The accompanying comment explains that near 2⁵³, dividing even an exact integer by 100 for display can give the wrong amount.

[Release fix #9339](https://actualbudget.org/docs/releases/) addressed amounts shown or saved at the wrong scale for currencies without decimals. The release notes told affected users to re-enter amounts.

The conversion helper `amountToInteger` takes `decimalPlaces` with a default of 2, while the type comment and API still specify two implied places. The callers were not traced, so the current storage scale for each currency remains unverified.

### Odoo and Frappe read decimals into floats

[Odoo 18's `Monetary` field](https://raw.githubusercontent.com/odoo/odoo/18.0/odoo/fields.py) pairs a `numeric` column with Python `float` values in memory. Odoo's `float_round` helper defaults to half-up and adjusts for floating-point error. The source comment uses `2.675`, whose binary approximation lies just below the decimal tie. That difference can change which way a value rounds to two places.

[Frappe's MariaDB adapter](https://raw.githubusercontent.com/frappe/frappe/develop/frappe/database/mariadb/database.py) maps `Currency` to `decimal(21,9)`. Its drivers load the values as Python floats. To check the arithmetic in either system, follow the value back out of the database.

## Which digits decide whether the books balance?

**hledger** changed its number type and its balancing rule in separate releases. The [changelog](https://raw.githubusercontent.com/simonmichael/hledger/master/hledger/CHANGES.md) records the switch to Decimal in 0.24 on 2014-12-25 (#118). Version 1.50 on 2025-09-03 moved transaction balancing to local precisions only (#2402). That release decoupled the precision used to balance each entry from the commodity's global display precision. `AmountStyle` carries formatting precision, with ties rounded to even for display.

**Beancount** replaced a fixed tolerance of `0.005` with [tolerance inferred per transaction and currency](https://beancount.github.io/docs/precision_tolerances/). `2.0`, `2.00` and `2.000` compare equal, but their trailing zeros give the balance check different information. Integer amounts contribute nothing to that inference.

## Which figure goes on the books?

Beancount's [comparison with ledger and hledger](https://beancount.github.io/docs/a_comparison_of_beancount_and_ledger_hledger/) argues against keeping every intermediate fraction indefinitely. Once an institution records a rounded amount, that figure is the one the journal must match for reconciliation. The author acknowledges that the implementation described there still kept some calculated results at full precision where it should have rounded them to the required unit.

The two `0.04` entries give a practical test. Enter both against a balancing entry of `−0.08`. At two places the printed amounts sum to zero. At one place they read `0.0`, `0.0` and `−0.1`. Change the report precision and run the balance check again. The printed figures may change. The transaction should still balance.

Next → [[06 Rates, Quantities and Rounding]].
