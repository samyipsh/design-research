# Recording Money Source Ledger

[[_ Recording Money Hub]] · Research snapshot **2026-12-14** (Asia/Singapore). Undated entries refer to that snapshot. Branch links can change.

**Measured** means executed locally with the output recorded. The other tables report sources read, including vendor documentation, project code and parsed data or schemas. Entries identify secondary sources and access gaps. A documented example establishes what the vendor reports.

## Measured here, not read

### SQLite 3.54.1 via Python 3.12 `sqlite3`

| Test | Observed result |
|---|---|
| `sum()` over decimal strings in TEXT | `2.7755575615628914e-17`, type `real` |
| `sum()` over INTEGER minor units | `0`, type `integer` |
| TEXT `v` holding `'0.10'` | `v = 0.1` false, `v = '0.10'` and `CAST(v AS REAL) = 0.1` true |
| `ORDER BY` on TEXT `'9.00', '10.00', '100.00'` | `10.00, 100.00, 9.00` |
| `sum()` over `'0.10', '$0.20', 'abc'` | `0.1` |
| Ordinary `DECIMAL(10,2)` column | Samples stored as `real` |
| STRICT declarations | `DECIMAL(10,2)` and `NUMERIC` gave `unknown datatype`. `TEXT`, `INTEGER` and `ANY` accepted |
| `'0.10'` into STRICT `INTEGER` | `cannot store REAL value in INTEGER column` |
| `CHECK (typeof(v) = 'integer')` | Accepted `10` and `'7'`, rejected `'0.10'` and `1.5` |
| `decimal_add`, `decimal_div`, `decimal_sum` | Unavailable in this connection |
| `9223372036854775807` and `1` | `+` returned `real`, `sum()` raised `integer overflow` |
| `sum()` over 1,000 copies of `0.01`, then over `1e16, 1.0, -1e16` | `10.0` and `1.0` respectively |
| `0.10, 0.20, 0.30, -0.60` | `sum()` returned `2.7755575615628914e-17`, inline `+` returned `1.1102230246251565e-16` |

The record omits the inputs to the first two sums and the values inserted into the ordinary `DECIMAL` column. In the final row the decimal inputs sum to zero, but their binary64 representations sum exactly to 2⁻⁵⁵, the aggregate result. These tests do not identify the summation algorithm.

### Decimal arithmetic and range

| Check | Result |
|---|---|
| CPython 3.12 `decimal` defaults | Precision 28 significant digits, `ROUND_HALF_EVEN` |
| Same context | `(Decimal(1)/3)*3 == 1` false, `(Decimal(2)/3)*3 == 2` true |
| [Money representations](money-representations.html), browser `BigInt` model against CPython `decimal` | Three of 12 division cases disagreed initially. After applying the context to multiplication as well as division, all 12 matched. The record omits the cases, browser version and Python context settings. |

**Derived** by taking the whole part of (2⁶³ − 1) × step, the largest positive whole units at 10⁻², 10⁻⁸ and 10⁻¹⁸ are 92,233,720,368,547,758, 92,233,720,368 and 9 respectively.

## Standards

| Evidence read | Scope |
|---|---|
| [SIX](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html), ISO 4217 Maintenance Agency | Publishes free lists. [ISO's summary](https://committee.iso.org/iso-4217-currency-codes.html) mentions subdivisions of 100 or 1,000. |
| [List One XML](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml), parsed, 2026-09-17 | 280 country entries, 178 distinct codes. Minor-unit counts by code are 0 (17), 2 (139), 3 (7), 4 (CLF and UYW) and N.A. (13). MGA and MRU both show 2, VND shows 0. |
| [List Three XML](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-three.xml), parsed, 2026-01-01 | 169 historical entries with country, name, code, number and withdrawal date. No minor-unit field. |
| Two bank-redistributed XSDs with `urn:iso:std:iso:20022:…` namespaces, parsed | `ActiveCurrencyAndAmount_SimpleType` restricts `xs:decimal` to `fractionDigits` 5, `totalDigits` 18 and `minInclusive` 0. |
| [General Decimal Arithmetic](https://speleotrove.com/decimal/) and [parameters](https://speleotrove.com/decimal/dbspec.html) | Cowlishaw gives decimal32/64/128 precisions of 7/16/34 digits, cites POWER6/7 and System z10 hardware and claims IEEE 754-2008 conformance. |
| [Cowlishaw's FAQ](https://speleotrove.com/decimal/decifaq1.html) | Manual scaling, regulatory arguments for base ten and significant trailing zeros. |

**Unread texts.** ISO 4217:2015 and the ANSI preview returned 403. The defining clause and earlier treatment of minor units remain unverified. ISO 20022 parts 1–8 required purchase at ISO, and iso20022.org returned 403. Only the public abstract of [IEEE 754-2019](https://standards.ieee.org/ieee/754/6210/) (2019-07-22) was accessible.

These texts are sold rather than withheld: ISO and IEEE fund part of their operations by selling what their committees write, a practice [ISO states plainly](https://help.iso.org/en/articles/376002-why-is-there-a-charge-for-standards) and which has been criticised for limiting adoption. The listed prices are modest — ISO 4217:2015 at CHF 44 from the [ISO store](https://www.iso.org/standard/64758.html), IEEE 754-2019 from about USD 114 at resellers, the same text also published as ISO/IEC 60559:2020. Neither was bought for this package, so the obstacle recorded above is automated access, not cost. What is free is the part carrying the figures used here: the maintenance agency's currency list as XML, ISO 20022's message schemas, and the decimal arithmetic specification on its author's own site. Every claim attributed to these standards therefore rests on an agency data file, a redistributed schema bearing the official namespace, or a secondary specification's conformance assertion — adequate for design, inadequate for a contract, where the clause text is what binds. *(Prices checked 2026-12-14 against vendor and reseller listings, not against an invoice.)*

## Payment platforms

| Vendor documentation and parsed schemas | Evidence |
|---|---|
| Stripe [Charge](https://docs.stripe.com/api/charges/object) and [currencies](https://docs.stripe.com/currencies) | Integer minor units. Special rules for ISK, UGX, HUF and TWD. The Charge reference gives a maximum of eight digits. The currencies page gives twelve for most card payments. The discrepancy remains unresolved. |
| Stripe [Price](https://docs.stripe.com/api/prices/object) | Integer `unit_amount` or decimal-string `unit_amount_decimal` with up to 12 places in minor units. |
| Stripe [global payouts](https://docs.stripe.com/global-payouts/payout-methods) | Minimum amounts suggest thousandths for BHD/JOD/KWD/OMR/TND in payouts. Charge handling remains unknown. |
| Adyen [Checkout v71 OpenAPI](https://raw.githubusercontent.com/Adyen/adyen-openapi/main/json/CheckoutService-v71.json) and [currency codes](https://docs.adyen.com/development-resources/currency-codes/) | `Amount` pairs a three-character currency with `int64` value. No “decimal” match in that schema. Documentation illustrates 0, 2 and 3 places. |
| Square [OpenAPI](https://raw.githubusercontent.com/square/connect-api-specification/master/api.json) and [monetary amounts](https://developer.squareup.com/docs/build-basics/common-data-types/working-with-monetary-amounts) | Order money fields reference `Money` with `int64` amount. Fractional `quantity` string up to 12 characters. Documentation covers zero-decimal currencies, omits three-decimal guidance. |
| PayPal [Orders v2 schema](https://developer.paypal.com/api/orders/v2/schema.json) and [currency codes](https://developer.paypal.com/api/rest/reference/currency-codes/) | Major-unit `money.value` string, pattern and length limit 32. Pattern permits `"0.001"`. HUF/JPY/TWD reject fractions. TND appears as a thousandths example in the schema but was absent alongside KWD/BHD/JOD/OMR from the currency page. |
| Shopify [GraphQL `Decimal`](https://shopify.dev/docs/api/admin-graphql/latest/scalars/Decimal) and [money field](https://shopify.dev/docs/api/app-home/latest/web-components/forms/money-field) | Arbitrary-precision string scalar. Input can admit fractions for zero-decimal currencies. Validate currency precision and calculate server-side with decimal arithmetic or integer cents. |

## Databases

Only SQLite ran locally. Other entries report vendor documentation except for the community wiki.

| Source | Evidence |
|---|---|
| SQLite [datatypes](https://www.sqlite.org/datatype3.html) and [STRICT](https://www.sqlite.org/stricttables.html) (3.37.0, 2021-11-27) | Five storage classes, signed 64-bit integers in memory. STRICT permits six type names, requires lossless conversion for typed columns and preserves values in `ANY`. |
| SQLite [floating point](https://www.sqlite.org/floatingpoint.html) and [aggregates](https://www.sqlite.org/lang_aggfunc.html) | Cents example. Decimal extension outside the amalgamation, no documented `decimal_div`. Floating `sum()` is approximate. Integer-only `sum()` raises on overflow, `total()` does not. |
| PostgreSQL [numeric types](https://www.postgresql.org/docs/current/datatype-numeric.html) | Recommends `numeric` for money, gives limits and warns of cost. NaN sorts high and equals itself. Ties round away from zero for `numeric`, usually to even for floats. Example −2.5 gives −3 and −2 respectively. |
| PostgreSQL [`money`](https://www.postgresql.org/docs/current/datatype-money.html), [8.2 manual](https://www.postgresql.org/docs/8.2/static/datatype-money.html) (2006), [community wiki](https://wiki.postgresql.org/wiki/Don%27t_Do_This) | Fractional precision follows `lc_monetary`. Published range assumes two places. No per-value currency. Wiki allows single-currency addition and subtraction without fractional cents. |
| MySQL 8.4 [fixed point](https://dev.mysql.com/doc/refman/8.4/en/fixed-point-types.html), [expressions](https://dev.mysql.com/doc/refman/8.4/en/precision-math-expressions.html), [overflow](https://dev.mysql.com/doc/refman/8.4/en/out-of-range-and-overflow.html) | Exact `DECIMAL`, M ≤ 65 and D ≤ 30. String operands can trigger approximate arithmetic. Non-strict mode clips out-of-range inserts to endpoints. |
| MySQL 8.4 [rounding](https://dev.mysql.com/doc/refman/8.4/en/precision-math-rounding.html) and [float troubleshooting](https://dev.mysql.com/doc/refman/8.4/en/problems-with-float.html) | Exact ties and `DECIMAL` inserts round away from zero. Approximate ties depend on the C library. Examples give `ROUND(2.5)` = 3 and `ROUND(25E-1)` = 2. Float guidance recommends tolerance comparisons. |
| MariaDB [`DECIMAL`](https://mariadb.com/docs/server/reference/data-types/numeric-data-types/decimal) | Scale limit 30 before 10.2.1, 38 from 10.2.1. |
| SQL Server [decimal](https://learn.microsoft.com/en-us/sql/t-sql/data-types/decimal-and-numeric-transact-sql), [result formulas](https://learn.microsoft.com/en-us/sql/t-sql/data-types/precision-scale-and-length-transact-sql), [money](https://learn.microsoft.com/en-us/sql/t-sql/data-types/money-and-smallmoney-transact-sql) | Precision defaults to 18, maximum 38. Each precision/scale pair defines a type. Multiplication or division can yield `decimal(38,6)`. Microsoft advises against `money` for calculations. |
| MongoDB [BSON](https://www.mongodb.com/docs/manual/reference/bson-types/), [monetary data](https://www.mongodb.com/docs/manual/tutorial/model-monetary-data/), [`$add`](https://www.mongodb.com/docs/manual/reference/operator/aggregation/add/) | Decimal128 has 34 digits, normal adjusted exponents −6143…+6144 and a non-normalised significand. Models include non-numeric storage. MongoDB prefers decimal and lists three conditions for scaling. Promotion order is int → long → double → decimal. A long overflow promotes to double. |

## Accounting and personal-finance systems

The source review included direct text searches of GnuCash `gnc-numeric.h`, Firefly III's first migration and Actual Budget `util.ts`. The Odoo helper review was delegated.

| Project source or documentation | Evidence |
|---|---|
| GnuCash [`gnc-numeric.h`](https://raw.githubusercontent.com/Gnucash/gnucash/stable/libgnucash/engine/gnc-numeric.h), [Numeric docs](https://code.gnucash.org/docs/STABLE/group__Numeric.html), `gnc-sql-column-table-entry.cpp` | Signed 64-bit numerator and denominator (header lines 58–62), SQL `_num` and `_denom` columns. Supports denominators other than powers of ten and requires a rounding policy. |
| GnuCash [commodity](https://raw.githubusercontent.com/Gnucash/gnucash/stable/libgnucash/engine/gnc-commodity.h) and [split](https://raw.githubusercontent.com/Gnucash/gnucash/stable/libgnucash/engine/Split.h) headers | Power-of-ten smallest commodity unit (SCU) with `GNC_COMMODITY_MAX_FRACTION` 10⁹. Set the parent account before the split amount so the account supplies its SCU. |
| ledger [`amount.cc`](https://raw.githubusercontent.com/ledger/ledger/master/src/amount.cc), [`amount.h`](https://raw.githubusercontent.com/ledger/ledger/master/src/amount.h), [manual](https://raw.githubusercontent.com/ledger/ledger/master/doc/ledger3.texi) | GMP `mpq_t` plus 16-bit display precision. Manual gives unreduced `100000/100` for `1000.00`, describes accommodation postings and defers decimal rendering. `--decimal-places` affects display. |
| hledger [`Types.hs`](https://raw.githubusercontent.com/simonmichael/hledger/master/hledger-lib/Hledger/Data/Types.hs), [`Data.Decimal`](https://hackage.haskell.org/package/Decimal/docs/Data-Decimal.html), [manual](https://raw.githubusercontent.com/simonmichael/hledger/master/hledger/hledger.m4.md) | `Quantity = Decimal` with separate `AmountStyle`. Exact addition, subtraction and multiplication within 255 places. Manual gives division error below 10⁻²⁵⁰ and half-even display rounding. |
| hledger [changelog](https://raw.githubusercontent.com/simonmichael/hledger/master/hledger/CHANGES.md) | 0.24 (2014-12-25) switched to Decimal, #118. 1.50 (2025-09-03) balances using local precisions only, #2402. |
| Firefly III [migration](https://raw.githubusercontent.com/firefly-iii/firefly-iii/main/database/migrations/2016_06_16_000002_create_main_tables.php) and [`Transaction.php`](https://raw.githubusercontent.com/firefly-iii/firefly-iii/main/app/Models/Transaction.php) | Amount `decimal(32,12)`, latitude `(12,8)`. Amount cast to string, arithmetic through bcmath. |
| Actual Budget [`util.ts`](https://raw.githubusercontent.com/actualbudget/actual/master/packages/loot-core/src/shared/util.ts), [`init.sql`](https://raw.githubusercontent.com/actualbudget/actual/master/packages/loot-core/src/server/sql/init.sql) | `IntegerAmount = number`, `MAX_SAFE_NUMBER = 2**51 - 1` with rationale, `amountToInteger(amount, decimalPlaces = 2)`, SQL `amount INTEGER`. |
| Actual Budget [API](https://actualbudget.org/docs/api/reference/) and [releases](https://actualbudget.org/docs/releases/) | Type comment and API describe ×100 across currencies (¥1,500 → 150000). Fix #9339 covered display or storage at the wrong scale for zero-decimal currencies. Users were advised to re-enter amounts. |
| Odoo [`fields.py`](https://raw.githubusercontent.com/odoo/odoo/18.0/odoo/fields.py) (18.0), `decimal_precision.py`, `res_currency.py`, `float_utils.py` | `Monetary(Field[float])` maps to `numeric`. Float fields default to `float8` without declared precision. Per-use digits, currency rounding factor and `float_round` default HALF-UP with an ulp correction citing 2.675. |
| Frappe [MariaDB `database.py`](https://raw.githubusercontent.com/frappe/frappe/develop/frappe/database/mariadb/database.py) | Maps Currency to `decimal(21,9)` and configures drivers to read it as Python `float`. |
| Beancount [tolerances](https://beancount.github.io/docs/precision_tolerances/) and locally read 3.2.3 `core/number.py`, `core/interpolate.py` | Python `Decimal`, default 28 significant digits. Written precision informs tolerance per transaction and currency. Integers contribute none. Former fixed 0.005 tolerance removed. |
| Beancount [comparison](https://beancount.github.io/docs/a_comparison_of_beancount_and_ledger_hledger/) | The author favours decimal because institutions round and says quantisation had yet to be applied. |

## Languages and libraries

| Source | Evidence |
|---|---|
| JDK 21 [`BigDecimal`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigDecimal.html) and [`RoundingMode`](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/RoundingMode.html) | Unscaled integer and 32-bit scale. Cohorts compare numerically equal while `equals` includes scale. Exact `divide` throws on non-terminating quotients. Eight modes include `UNNECESSARY`, which throws when rounding is required. |
| Joda-Money [`Money`](https://www.joda.org/joda-money/apidocs/org.joda.money/org/joda/money/Money.html), [`BigMoney`](https://www.joda.org/joda-money/apidocs/org.joda.money/org/joda/money/BigMoney.html), [source](https://raw.githubusercontent.com/JodaOrg/joda-money/main/src/main/java/org/joda/money/Money.java) | `Money` wraps one `BigMoney` and enforces currency scale. Exact conversion fails if rounding is required. |
| [JSR-354](https://jcp.org/en/jsr/detail?id=354) and [`MonetaryAmount`](https://raw.githubusercontent.com/JavaMoney/jsr354-api/master/src/main/java/javax/money/MonetaryAmount.java) | Interface and `MonetaryContext` leave representation open. Final release 2015-05-13, maintenance since 2020-06-29. |
| .NET [`System.Decimal`](https://learn.microsoft.com/en-us/dotnet/api/system.decimal) and [floating-point types](https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/builtin-types/floating-point-numeric-types) | 16 bytes, 96-bit coefficient, exponent −28…0, 28–29 digits, no NaN or infinity. |
| Python 3 [`decimal`](https://docs.python.org/3/library/decimal.html) | Default precision 28, preserves trailing zeros. References IEEE 754 for `clamp` and `IEEEContext` and IEEE 854 for NaN comparison. |
| [`rust_decimal`](https://docs.rs/rust_decimal/latest/rust_decimal/struct.Decimal.html) | 96-bit coefficient, scale 0–28, maximum 79,228,162,514,264,337,593,543,950,335. Internal layout declared unstable. |
| [IBM Db2 11.5 DECFLOAT](https://www.ibm.com/docs/en/SSEPGG_11.5.0/com.ibm.db2.luw.sql.ref.doc/doc/r0008469.html) and [GCC decimal float](https://gcc.gnu.org/onlinedocs/gcc/Decimal-Float.html) | Db2 offers 16 or 34 digits with decimal64/128 exponent ranges. GCC implements an N1312 draft extension on selected targets. |

## Claims checked

| Claim | Finding within the sources above |
|---|---|
| Minor units take 0, 2 or 3 places | SIX List One also has 4 and N.A. |
| MGA and MRU encode fifths in the lists | List One gives both 2. List Three omits the field. |
| ISO 20022 fixes two places | The inspected type permits five fractional digits within 18 total. |
| PostgreSQL deprecates `money` | The 8.2 warning disappeared in 8.3. |
| .NET `decimal` is decimal128 | Microsoft explicitly distinguishes its format from IEEE 754. |
| Python claims IEEE 754-2008 conformance | Python names General Decimal Arithmetic, whose author claims conformance. |
| Integer charge APIs exclude sub-cent prices | Stripe supports fractional minor units on prices. |
| Integer minor units are standard across providers | Stripe, Adyen and Square use integer minor units. PayPal and Shopify use decimal strings in major units. |
| Stripe's currency page explains three-decimal currencies | Search found mentions only in metadata. |
| Stripe requires rounding to tens for those currencies | No such instruction found on that page. |
| Joda-Money examples match SIX | Javadoc gives VND one place, List One gives zero. |
| SQLite `DECIMAL(10,2)` enforces fixed decimals | Ordinary tables give NUMERIC affinity. Integers, reals and text can occur. |
| GnuCash stores integer cents | Its SQL mapping stores rational pairs. |
| hledger decimals have unlimited scale | `Data.Decimal` has an unbounded integer coefficient and a `Word8` scale. |
| ERPNext's column proves decimal arithmetic | The Frappe MariaDB path reads floats. |
| Odoo stores Monetary as a float | The field uses float in Python and `numeric` in SQL. |
| Firefly III chose 32,12 for crypto and FX | No supporting rationale found. |

## Could not verify

- **SQLite and database behaviour.** The forum attribution of compensated summation remains unconfirmed. SQLite documents an approximation. PostgreSQL locale effects, SQL Server result scales and MySQL clipping were read only.
- **Payment limits.** Adyen, Square, PayPal and Shopify business maxima beyond format limits, PayPal's response to excess decimals for two-place currencies and Shopify's stored precision remain unresolved.
- **Actual Budget.** The review did not trace calls to the conversion helper, so the current storage scale remains uncertain.
- **Project history.** Firefly III's documentation site returned 403 and inspected comments gave no rationale. The hledger #118 mailing-list link yielded no text. No GnuCash migration entry surfaced in NEWS. History before 2000 was unexamined.
- **Documentation coverage.** Searches of Odoo and Frappe indexes found no column declarations. The mappings above come from code.
- **Language support.** Whether the JDK shipped `javax.money` and whether Java or Rust standard libraries include IEEE decimal types remain unverified.
