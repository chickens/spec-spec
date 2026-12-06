---
key: PAY
references: [SHOP, CART]
---

# Payments

Takes payment for an order. A wrong charge costs more than a slow one, so correctness comes first.

## Scope

| This spec | What |
| --- | --- |
| Covers | Which payments are accepted, what the customer is told, and what is stored |
| Leaves | The payment provider's library, logging, and retries |

## Terms

| Term | Meaning | ID |
| --- | --- | --- |
| Charge | One attempt to take the total of an order from a card | <a id="PAY-charge"></a>PAY-charge |

## Requirements

### Charging

The customer pays by card. The payment provider makes the charge, and tells Shop whether it was accepted.

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="PAY-charged-once"></a>PAY-charged-once | | An order is charged once, for its total ([CART-order-total]) | |
| <a id="PAY-declined-unpaid"></a>PAY-declined-unpaid | | A charge that the card issuer declines leaves the order unpaid | |
| <a id="PAY-no-card-numbers"></a>PAY-no-card-numbers | | A card number is never stored ([SHOP-no-card-data]) | |
| <a id="PAY-double-payment"></a>PAY-double-payment | The customer pays for an unpaid order twice in one second | One charge is made | [PAY-charged-once] |

### Messages

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="PAY-declined-message"></a>PAY-declined-message | The card is declined | The customer is told `Your card was declined` | |
| <a id="PAY-provider-down-message"></a>PAY-provider-down-message | The provider cannot be reached | The customer is told `Try again in a minute` | |

## Why

| Row | Why |
| --- | --- |
| [PAY-charged-once] | A double charge has to be found and refunded by hand |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-refunds"></a>PAY-refunds | Are refunds made from here? | No refund is built |

[CART-order-total]: ../cart/SPEC.md#CART-order-total
[PAY-charged-once]: #PAY-charged-once
[SHOP-no-card-data]: ../SPEC.md#SHOP-no-card-data
