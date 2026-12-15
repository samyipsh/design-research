# 03 What Your Database Actually Gives You

~7 min. Can the database tell you whether a set of entries balances? In SQLite, four decimal strings summed to a tiny positive number. The same amounts in integer minor units summed to exactly zero.

## SQLite

All **measured** results in this chapter come from SQLite 3.54.1 via Python 3.12 `sqlite3`. The sections on the other engines report documentation only. The [[Recording Money Source Ledger]] lists the tests and sources.

### Follow 0.10 through a query

The first three tests try to store `'0.10'` in different columns. For the balance test, the four entries were `0.10`, `0.20`, `0.30` and `-0.60`.

| Step | Input or expression | Measured result |
|---|---|---|
| Insert into ordinary `DECIMAL(10,2)` | `'0.10'`, `0.105`, `'123.456789'` | All three became `REAL`. SQLite stored `0.1`, `0.105` and `123.456789` without rounding to two places. |
| Insert into `TEXT` | `'0.10'` | Stored as `'0.10'` |
| Insert into `INTEGER` in a `STRICT` table | `'0.10'` | Rejected as a `REAL` value |
| Compare the text | `v = 0.1` | False. Both `v = '0.10'` and `CAST(v AS REAL) = 0.1` were true. |
| Sum the four entries as text | `sum(v)` | `2.7755575615628914e-17` (`real`) |
| Sum the same entries in hundredths | `sum(v)` over `10, 20, 30, -60` | `0` (`integer`) |
| Add at the signed integer limit | `9223372036854775807 + 1` | `9.223372036854776e+18` (`real`). The type changed silently, though 2⁶³ is exactly representable. |
| Aggregate the same two integers | `sum(v)` | `integer overflow` |

SQLite's [affinity rules](https://www.sqlite.org/datatype3.html) explain both the insert and the comparison. The five storage classes are `NULL`, `INTEGER`, `REAL`, `TEXT` and `BLOB`. An ordinary table keeps `DECIMAL(10,2)` in its schema but enforces neither limit. Its NUMERIC affinity can turn decimal text into an integer or a real. In the comparison, TEXT affinity converts the literal `0.1` to `'0.1'`, so the trailing zero matters.

**Measured.** `ORDER BY` sorted the text as `'10.00', '100.00', '9.00'`. Summing `'0.10'`, `'$0.20'` and `'abc'` gave `0.1` with no error. The last two strings contributed zero. Validate the input before summing it, since the result gives no indication that a row was malformed.

### Enforcing integer storage

[STRICT tables](https://www.sqlite.org/stricttables.html), introduced in SQLite 3.37.0 on 2021-11-27, allow `INT`, `INTEGER`, `REAL`, `TEXT`, `BLOB` and `ANY`. `ANY` preserves the incoming type, so it can hold both integers and text. For amounts already converted to a fixed unit, `STRICT` with `INTEGER` enforces lossless conversion.

**Measured.** Creating a `STRICT` table failed for `DECIMAL(10,2)` and `NUMERIC` and succeeded for `TEXT`, `INTEGER` and `ANY`. In an ordinary column with INTEGER affinity, `CHECK (typeof(v) = 'integer')` accepted `10` and `'7'` after affinity conversion and rejected `'0.10'` and `1.5`.

The check also rules out `NULL`, which a nullable `INTEGER` column in a `STRICT` table allows. Neither approach catches a caller who supplies `10` intending ten whole units when the column counts hundredths. Naming the unit in the schema makes that mistake easier to spot.

### Which sum did you run?

SQLite [documents](https://www.sqlite.org/lang_aggfunc.html) an overflow error if an all-integer `sum()` exceeds the signed integer range at any step. A floating-point input can switch the aggregate to approximate arithmetic. `total()` never raises integer overflow.

**Measured.** Summing 1,000 rows of `0.01` gave `10.0`. Summing `1e16, 1.0, -1e16` gave `1.0`. Both results are consistent with compensated summation, though the algorithm remains unverified. For the four entries above, numeric `sum()` left the same residual as the text sum, while `0.1 + 0.2 + 0.3 - 0.6` left `1.1102230246251565e-16`.

For exact arithmetic on decimal text, SQLite's [decimal extension](https://www.sqlite.org/floatingpoint.html) provides `decimal_add`, `decimal_sub`, `decimal_mul`, `decimal_cmp`, `decimal_sum` and a `decimal` collation that sorts decimal strings in numeric order. There is no `decimal_div` because some quotients have no finite decimal expansion. SQLite bundles the extension with the command-line shell and omits it from its single-file library distribution (the amalgamation).

**Measured.** The Python build tested here lacked `decimal_add` and `decimal_sum`. Test for these functions on your application's connection.

## PostgreSQL

PostgreSQL recommends [`numeric`](https://www.postgresql.org/docs/current/datatype-numeric.html) for exact monetary calculations and warns that arithmetic is much slower than with integers or floats. Unconstrained `numeric` allows 131,072 digits before the point and 16,383 after it. Explicit precision tops out at 1,000.

- `numeric` rounds ties away from zero. On most machines `real` and `double precision` round ties to even. In the documented example, −2.5 becomes −3 as `numeric` and −2 as `double precision`.
- Of PostgreSQL's `numeric` columns, only those without a precision limit can store infinities. For sorting and indexing, PostgreSQL treats `NaN` as equal to itself and greater than every other numeric value.

[`money`](https://www.postgresql.org/docs/current/datatype-money.html) stores eight bytes with no currency code. Its fractional precision comes from `lc_monetary`. At two places the range is −92,233,720,368,547,758.08 to +92,233,720,368,547,758.07. A change in fractional precision changes how to interpret the stored units. A locale mismatch can also prevent a dump from loading.

The [8.2 deprecation notice](https://www.postgresql.org/docs/8.2/static/datatype-money.html) was gone by 8.3. The [community wiki](https://wiki.postgresql.org/wiki/Don%27t_Do_This) allows a narrow use case involving one currency, no fractional cents and only addition and subtraction.

## MySQL and MariaDB

MySQL 8.4 [`DECIMAL`](https://dev.mysql.com/doc/refman/8.4/en/fixed-point-types.html) stores up to 65 digits, including at most 30 fractional places. [MariaDB](https://mariadb.com/docs/server/reference/data-types/numeric-data-types/decimal) raised its scale limit from 30 to 38 in 10.2.1.

| MySQL 8.4 operation | Documented behaviour |
|---|---|
| [Numeric expression](https://dev.mysql.com/doc/refman/8.4/en/precision-math-expressions.html) with a string operand | Conversion to double makes the expression approximate. |
| [Round a tie](https://dev.mysql.com/doc/refman/8.4/en/precision-math-rounding.html) | Exact `ROUND(2.5)` gives `3`. The manual shows `2` for approximate `ROUND(25E-1)`, whose tie handling depends on the platform. |
| Division by zero | A query can return `NULL`. A write can fail when strict mode and the division-by-zero error mode are both enabled. |
| [Out-of-range assignment](https://dev.mysql.com/doc/refman/8.4/en/out-of-range-and-overflow.html) outside strict mode | MySQL stores the nearest endpoint of the column's range and issues a warning. |

For [floating-point comparisons](https://dev.mysql.com/doc/refman/8.4/en/problems-with-float.html), the manual recommends testing against a tolerance.

## SQL Server

Each [`decimal` or `numeric`](https://learn.microsoft.com/en-us/sql/t-sql/data-types/decimal-and-numeric-transact-sql) precision and scale pair defines a distinct type. Precision runs from 1 to 38. The default is `decimal(18,0)`, which explains why Microsoft's cast of `3148.29` from `money` to plain `decimal` yields `3148`. SQL Server's `money` stores eight bytes with four fractional places. Microsoft warns that [`money` and `smallmoney`](https://learn.microsoft.com/en-us/sql/t-sql/data-types/money-and-smallmoney-transact-sql) can truncate during calculations and recommends `decimal` with at least four fractional places.

For multiplication and division, the [result type](https://learn.microsoft.com/en-us/sql/t-sql/data-types/precision-scale-and-length-transact-sql) depends on the operands' declared types. When the calculated type needs more than 32 integral digits and more than six fractional places, SQL Server uses `decimal(38,6)`. The value may round or overflow.

Microsoft's example multiplies two `decimal(30,10)` values. Applying the multiplication rule before the 38-digit cap gives a precision of `30 + 30 + 1 = 61` and a scale of `10 + 10 = 20`. That leaves 41 integral digits in the calculated type. The six-place rule applies even though the product itself is tiny. The example returns `0.000001`.

## MongoDB

[MongoDB's monetary data guide](https://www.mongodb.com/docs/manual/tutorial/model-monetary-data/) prefers `decimal128` over a scaled `long` for server-side arithmetic and exact matches. Its alternative stores an exact string alongside a double for approximate range queries, then filters the candidates on the client.

MongoDB's [BSON `decimal128`](https://www.mongodb.com/docs/manual/reference/bson-types/) (type 19) permits multiple representations of the same value because the significand need not be normalised. [IBM's format parameters](https://speleotrove.com/decimal/dbspec.html) give 34 significant digits and an adjusted exponent range of −6143 to +6144 for normal values. Subnormals extend below that range.

For mixed inputs, [`$add`](https://www.mongodb.com/docs/manual/reference/operator/aggregation/add/) promotes along `int → long → double → decimal`. Integer overflow promotes an `int` to `long` and a `long` to `double`, where precision can be lost. Later promotion to decimal cannot recover discarded digits.

For a balance check, test both the value and the result type at the largest intermediate total your application permits. The SQLite addition above shows why a correct answer alone can miss a change of type.

Next → [[04 What Payment Platforms Chose]].
