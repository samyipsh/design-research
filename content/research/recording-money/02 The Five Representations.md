# 02 The Five Representations

~14 min. To charge 5 ISK, Stripe expects `500`. The currency list gives ISK zero decimal places. To see how both can be right, separate the currency's reference digits, the way a field encodes an amount and the smallest increment an operation accepts.

## Where the scale comes from

### Currency reference data

[SIX](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html), the ISO 4217 Maintenance Agency, published the [List One XML](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml) used here on 2026-09-17. Parsing its 280 country entries yielded **178 distinct codes**.

| Minor-unit digits | Count | Currency codes |
|---|---:|---|
| 0 | 17 | BIF, CLP, DJF, GNF, ISK, JPY, KMF, KRW, PYG, RWF, UGX, UYI, VND, VUV, XAF, XOF, XPF |
| 2 | 139 | Includes MGA and MRU |
| 3 | 7 | BHD, IQD, JOD, KWD, LYD, OMR, TND |
| 4 | 2 | CLF, UYW |
| N.A. | 13 | XAG, XAU, XBA, XBB, XBC, XBD, XDR, XPD, XPT, XSU, XTS, XUA, XXX |

A `CHECK (minor_digits IN (0,2,3))` constraint would reject CLF and UYW. Keep `N.A.` distinct from zero.

The historical [List Three](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-three.xml) has no minor-unit field. Whether earlier editions of ISO 4217 recorded non-decimal subdivisions remains unresolved. The [[Recording Money Source Ledger|source ledger]] lists the data files and schemas examined here. The full texts of ISO 4217, ISO 20022 and IEEE 754 were unavailable.

### Payment instructions

[Stripe's currency rules](https://docs.stripe.com/currencies) distinguish the multiplier used to encode an amount from the increment allowed for a particular operation.

| Currency | Encoding | Accepted increments |
|---|---|---|
| ISK, UGX | Multiply major units by 100 | Whole units only. The integer must end in `00`. |
| HUF, TWD | Multiply major units by 100 for charges and manual payouts | Charges can include hundredths. Manual payouts require multiples of 100. |

For ISK or UGX, using the zero-digit entry as the API scale gives an integer one hundredth of the required size. For HUF and TWD, a correctly scaled charge amount can still fail payout validation. Convert to the processor's scale and validate the increment even if you use one fixed scale internally.

The field matters too. Stripe documents an integer [charge amount](https://docs.stripe.com/api/charges/object) and a string [`unit_amount_decimal`](https://docs.stripe.com/api/prices/object) with up to 12 decimal places for prices.

### Message fields and library rules

Two ISO 20022 XML schemas redistributed by a bank define `ActiveCurrencyAndAmount_SimpleType` as a nonnegative decimal with **at most 18 total digits and at most five fractional digits**. Those limits alone cannot establish whether a particular JPY payment is valid. If a destination accepts only multiples of `0.01`, decide whether to reject finer amounts or round them under an agreed rule.

[Joda-Money `Money`](https://www.joda.org/joda-money/apidocs/org.joda.money/org/joda/money/Money.html) enforces the library's currency scale. [`BigMoney`](https://www.joda.org/joda-money/apidocs/org.joda.money/org/joda/money/BigMoney.html) allows finer values. Converting to `Money` without a rounding mode throws if rounding is necessary. Check the reference data separately. The library documentation's VND example gives one decimal place, while List One gives zero.

## The comparison

Take a tenth of a cent, `0.001` dollars. What gets stored, and what has to fit when you add more postings in the same currency?

| Representation | How it stores `0.001` | What exact addition requires |
|---|---|---|
| Binary floating point | A nearby binary fraction | Exact binary inputs and intermediate sums within precision and range |
| Scaled integer | `1` at scale 3 | Aligned scales and room for every integer sum |
| Fixed-width decimal | `1 × 10⁻³` | Each result must fit the coefficient and exponent limits |
| Arbitrary-precision decimal | Coefficient `1`, scale 3 | Enough working precision and range for the calculation |
| Rational | `1/1000` | Numerators and denominators that fit throughout the calculation |

## The five representations

### 1. Binary floating point

Binary64 can store quarters and halves exactly, so `0.25 + 0.50` gives exactly `0.75`. A finite binary fraction has a power of two as its reduced denominator. The denominator of `1/1000` contains factors of five. Its nearest binary64 value is `0.001000000000000000020816681711721685132943093776702880859375`.

**Measured on SQLite 3.54.1 via Python 3.12 `sqlite3`.** The first two calculations used the same inputs in the same order. Both should have returned zero.

| Inputs | Operation | Result |
|---|---|---|
| `0.10, 0.20, 0.30, -0.60` | `SUM()` | `2.7755575615628914e-17` |
| `0.10, 0.20, 0.30, -0.60` | Inline `+` | `1.1102230246251565e-16` |
| 1,000 copies of `0.01` | `SUM()` | Exactly `10.0` |

[SQLite documents](https://www.sqlite.org/lang_aggfunc.html) an approximate sum for floating-point inputs. [PostgreSQL](https://www.postgresql.org/docs/current/datatype-numeric.html) recommends `numeric` for exact monetary amounts. [MySQL's float guidance](https://dev.mysql.com/doc/refman/8.4/en/problems-with-float.html) suggests comparing within a tolerance. Applying a tolerance to a balance check would allow a nonzero residual to pass.

Check the application path too. [Frappe's MariaDB driver configuration](https://raw.githubusercontent.com/frappe/frappe/develop/frappe/database/mariadb/database.py) loads `decimal(21,9)` currency values as Python floats. [Odoo 18](https://raw.githubusercontent.com/odoo/odoo/18.0/odoo/fields.py) pairs a `numeric` column with a float monetary field.

### 2. Scaled integer

An integer and a scale `(n, s)` represent `n / 10ˢ`. Within range, integers at a common scale support exact addition, subtraction and multiplication by an integer. Raw integer ordering works for a common unit and scale. Across scales, `(200, 0)` means 200 and `(1234, 2)` means 12.34. Sorting by the integer alone reverses them.

[MongoDB's monetary modelling guide](https://www.mongodb.com/docs/manual/tutorial/model-monetary-data/) describes deriving a constant scale factor from the currency. You can also fix the scale in the schema or carry it with the integer. With variable scales, `(1, 0)` and `(100, 2)` represent the same amount. Decide how a key should treat them.

[Cowlishaw's decimal FAQ](https://speleotrove.com/decimal/decifaq1.html) identifies two costs of manual scaling. Callers can apply the wrong factor, and accommodating both large and small values can require extra digits. Moving a fixed-width integer column from cents to tenths of a cent [cuts its range tenfold](int64-headroom.html). Rates, quantities and intermediate calculations can use separate scales. See [[06 Rates, Quantities and Rounding]].

**Check overflow for each operation.** In the same SQLite tests, adding one to `2⁶³ − 1` with `+` produced a `real`. Integer `SUM()` raised `integer overflow`. [MongoDB documents](https://www.mongodb.com/docs/manual/reference/operator/aggregation/add/) promotion from `long` to `double` on `$add` overflow. See [[03 What Your Database Actually Gives You]].

### 3. Fixed-width decimal

[Cowlishaw's specification](https://speleotrove.com/decimal/dbspec.html) gives decimal32, decimal64 and decimal128 **7, 16 and 34 significant digits** respectively. For normal decimal128 values the adjusted exponent ranges from −6143 to +6144. Each value carries its own exponent. Even so, `10³⁴` and `1` each fit decimal128 while their exact sum needs 35 digits.

[Db2](https://www.ibm.com/docs/en/SSEPGG_11.5.0/com.ibm.db2.luw.sql.ref.doc/doc/r0008469.html) documents 16- and 34-digit `DECFLOAT`. [MongoDB](https://www.mongodb.com/docs/manual/reference/bson-types/) documents BSON `decimal128` with a non-normalised significand. [GCC](https://gcc.gnu.org/onlinedocs/gcc/Decimal-Float.html) offers decimal floating point on some targets. [General Decimal Arithmetic](https://speleotrove.com/decimal/) describes hardware support on POWER6, POWER7 and System z10.

[.NET `System.Decimal`](https://learn.microsoft.com/en-us/dotnet/api/system.decimal) and [`rust_decimal`](https://docs.rs/rust_decimal/latest/rust_decimal/struct.Decimal.html) use a 96-bit coefficient multiplied by `10⁻ˢ`, with scale 0 through 28. Their maximum is `2⁹⁶ − 1`, or `79,228,162,514,264,337,593,543,950,335`. Both can hold `1.25`, but neither covers decimal128's full precision and range.

Microsoft describes its [16-byte type](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/floating-point-numeric-types) as a non-IEEE format with 28–29 digits and no NaN or infinity. The Rust library labels its internal representation unstable. Matching numeric limits give no guarantee of matching byte layouts.

### 4. Arbitrary-precision decimal

[Java `BigDecimal`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigDecimal.html) combines an arbitrary-precision integer with a 32-bit scale. **Should `2.50` and `2.5` be the same key?** Java calls them members of one cohort. `compareTo` returns zero, while `equals` returns false. A sorted set using natural order and a hash set can therefore disagree about duplicates.

Normalising for a key can discard meaningful trailing zeros. [Python `decimal`](https://docs.python.org/3/library/decimal.html) preserves them in `1.30 + 1.20 = 2.50`. Keep the written scale separately if you need both numeric equality and the original precision.

No finite decimal precision can express one third. Java's exact `divide` throws for that quotient. Supply a precision and [rounding mode](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/RoundingMode.html) when rounding is allowed. Python's default context uses 28 significant digits. [Try dividing by three and multiplying back](money-representations.html). The companion's browser `BigInt` calculations matched CPython `decimal` in 12 division cases after accounting for rounding at both steps.

For interchange, check the receiver's precision and exponent limits. Python documents `decimal` as implementing General Decimal Arithmetic, whose author claims IEEE 754-2008 conformance. Python provides `IEEEContext` and the `clamp` setting for working within fixed-width limits.

PostgreSQL documents up to 131,072 integral and 16,383 fractional digits for unconstrained `numeric` and warns that calculations are slower than integer or floating-point arithmetic. [MySQL 8.4](https://dev.mysql.com/doc/refman/8.4/en/fixed-point-types.html) and [SQL Server](https://learn.microsoft.com/en-us/sql/t-sql/data-types/decimal-and-numeric-transact-sql) document bounded fixed-point decimals with maximum precisions of 65 and 38 digits respectively.

### 5. Rational

A fraction keeps a third of a cent as `1/300` of a dollar. With unbounded integers, dividing by any nonzero rational gives another rational. For a unique key, reduce the fraction and make the denominator positive.

[Ledger](https://raw.githubusercontent.com/ledger/ledger/master/src/amount.h) uses a GMP rational and tracks display precision separately. Its [manual](https://raw.githubusercontent.com/ledger/ledger/master/doc/ledger3.texi) describes deferring decimal rendering and using accommodation postings for rounding differences.

[GnuCash](https://raw.githubusercontent.com/Gnucash/gnucash/stable/libgnucash/engine/gnc-numeric.h) uses signed 64-bit integers for the numerator and denominator. Halve `1/(2⁶³ − 1)` and the reduced denominator becomes `18,446,744,073,709,551,614`, too large for that field. The account supplies the posting unit. [GnuCash documents](https://code.gnucash.org/docs/STABLE/group__Numeric.html) support for non-decimal fractions and explicit rounding control.

GnuCash persists the pair in separate SQL columns, `_num` and `_denom`. If denominators differ, summing the numerator column alone gives no meaningful balance. Convert to a common denominator or add the fractions with rational arithmetic. See [[05 What Accounting Systems Chose]].

Continue to [[04 What Payment Platforms Chose]].
