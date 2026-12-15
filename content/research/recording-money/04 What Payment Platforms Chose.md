# 04 What Payment Platforms Chose

~5 min. For USD 10.99, three of the five fields below take `1099` and two take `"10.99"`. Even after you choose the right unit, the operation can change which amounts you may send.

## What goes in the amount field?

| Platform | Fields | Type and unit | USD 10.99 |
|---|---|---|---|
| [Stripe Charge](https://docs.stripe.com/api/charges/object) | `amount` and `currency` | Integer in minor units | `1099` |
| [Adyen Checkout v71](https://raw.githubusercontent.com/Adyen/adyen-openapi/main/json/CheckoutService-v71.json) | `amount: {currency, value}` | int64 in minor units | `1099` |
| [Square](https://raw.githubusercontent.com/square/connect-api-specification/master/api.json) | `amount_money: {amount, currency}` | int64 in minor units | `1099` |
| [PayPal Orders v2](https://developer.paypal.com/api/orders/v2/schema.json) | `amount: {currency_code, value}` | Decimal string in major units | `"10.99"` |
| [Shopify](https://shopify.dev/docs/api/admin-graphql/latest/scalars/Decimal) | `MoneyV2 {amount, currencyCode}` | `Decimal` string in major units | `"10.99"` |

For an integer field with `d` decimal places, multiply the major-unit amount by 10ᵈ. A factor of 100 applies when `d = 2`. [Adyen's examples](https://docs.adyen.com/development-resources/currency-codes/) span zero, two and three places. The integer for 10 JPY is `10`, while 10 BHD takes `10000`.

The [[Recording Money Source Ledger]] lists the vendor pages and the three schemas checked for Adyen, Square and PayPal. A type or length limit describes what a field can hold. The sources reviewed did not establish transaction maximums for Adyen, Square, PayPal or Shopify.

## Stripe uses two rules for the same currency

**Scale** tells you how to encode a value. **Increment** tells you which encoded values are allowed. Consider a HUF charge and a manual HUF payout. Both use hundredths on the wire. Only the payout requires the integer to be divisible by 100.

| Operation | Encoding | Allowed increment | Evidence |
|---|---|---|---|
| USD charge | `1000` for 10 USD | One cent | [Charge](https://docs.stripe.com/api/charges/object) and [currency rules](https://docs.stripe.com/currencies) |
| JPY charge | `10` for 10 JPY | One yen | Currency rules |
| ISK or UGX charge | `500` for 5 whole units, for backward compatibility | Whole units only, encoded in steps of 100 | Currency rules |
| HUF or TWD charge | Integer hundredths | One hundredth | Currency rules |
| HUF or TWD manual payout | Integer hundredths | Whole units only, encoded in steps of 100 | Currency rules |
| USD unit price | `unit_amount_decimal`, a string in cents | Up to 12 fractional places **within a cent** | [Price](https://docs.stripe.com/api/prices/object) |
| BHD, JOD, KWD, OMR or TND payout | Thousandths (inferred) | Unverified | [Global payout minima](https://docs.stripe.com/global-payouts/payout-methods) |

[Try the same amount as a charge, a payout and a unit price](payment-amounts.html).

For 5 ISK, sending `5` would violate the documented multiple-of-100 rule. The instructions specify `500`. They do not say what would happen to a request containing `5`.

[SIX List One](https://www.six-group.com/dam/download/financial-information/data-center/iso-currrency/lists/list-one.xml), published 2026-09-17 by the ISO 4217 Maintenance Agency, has 280 country entries covering 178 distinct codes. Of those codes, 17 specify zero places, 139 specify two, seven specify three, two specify four and 13 are marked `N.A.`.

[MongoDB's scaled-integer model](https://www.mongodb.com/docs/manual/tutorial/model-monetary-data/) assumes the application can determine a scale from the currency. For these payment fields, look up the platform, field, currency and operation together. Use the scale to encode the amount and the increment to check it before submission.

Two questions remain open in the Stripe sources reviewed.

- **Three-decimal charges.** The currencies page mentions three-decimal currencies in its metadata but gives no three-decimal rule in the body. Payout minima cannot tell us which charge amounts Stripe accepts or how it rounds them.
- **Maximum amount.** The Charge reference gives eight digits. The currencies page gives twelve for most card payments. The sources checked do not reconcile those scopes.

## Prices and quantities

A unit price of USD 0.001 is one tenth of a cent. Stripe's Price field can express that rate as `"0.1"`. The integer USD charge field has no way to encode a tenth of a cent.

Adyen declares `Amount.value` as an integer beside a three-character currency code. A search for `decimal` returned no matches in the Checkout v71 schema. That search leaves other ways of specifying a price unresolved.

Square's order fields for base prices, line totals, taxes, discounts and service charges all refer to `Money`. The separate `quantity` string allows up to 12 characters and can carry a fraction. Dividing a total by a quantity gives an implied rate, but the quantity field alone tells us neither how to submit that rate nor how Square computes it. Square's [amount guide](https://developer.squareup.com/docs/build-basics/common-data-types/working-with-monetary-amounts) covers zero-decimal currencies and gives no three-decimal rule.

## Can you send USD 0.001 as a string?

**PayPal.** The Orders v2 pattern accepts an integer or decimal fraction with an optional minus sign and a maximum length of 32 characters. The string `"0.001"` fits. Whether a USD order accepts it remains unverified. PayPal's [currency list](https://developer.paypal.com/api/rest/reference/currency-codes/) explicitly says decimal amounts raise an error for HUF, JPY and TWD. The schema illustrates thousandths with TND, yet the checked list omits TND, KWD, BHD, JOD and OMR. The example alone cannot establish currency support.

**Shopify.** The `Decimal` scalar supports signed numbers of arbitrary precision. Shopify gives `"29.999"` as an example, and the scalar can also represent `"0.001"`. The sources checked leave both order acceptance and storage of a sub-cent USD amount open. The [money field](https://shopify.dev/docs/api/app-home/latest/web-components/forms/money-field) can accept fractional input even for zero-decimal currencies. Shopify advises validating decimal places on the backend and calculating there with decimal arithmetic or integer cents. Converting the input strings to JavaScript numbers can introduce floating-point errors.

Next → [[05 What Accounting Systems Chose]] compares eight systems that record amounts, check balances and print totals.
