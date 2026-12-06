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

| ID | Term | Meaning |
| --- | --- | --- |
| <a id="PAY-charge"></a>PAY-charge | Charge | One attempt to take the total of an order from a card |

## Requirements

### Charging

| ID | Requirement |
| --- | --- |
| <a id="PAY-charged-once"></a>PAY-charged-once | An order is charged once, for its total ([CART-order-total]) |
| <a id="PAY-declined-unpaid"></a>PAY-declined-unpaid | A charge that the card issuer declines leaves the order unpaid |

### Messages

| ID | When | Requirement |
| --- | --- | --- |
| <a id="PAY-declined-message"></a>PAY-declined-message | The card is declined | The customer is told `Your card was declined` |
| <a id="PAY-provider-down-message"></a>PAY-provider-down-message | The provider cannot be reached | The customer is told `Try again in a minute` |

## Must not

| ID | Must not |
| --- | --- |
| <a id="PAY-no-card-numbers"></a>PAY-no-card-numbers | A card number is never stored ([SHOP-no-card-data]) |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="PAY-double-payment"></a>PAY-double-payment | An unpaid order | The customer pays twice in one second | One charge is made | [PAY-charged-once] |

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
