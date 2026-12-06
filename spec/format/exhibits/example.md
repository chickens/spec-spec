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
| <a id="PAY-T01"></a>PAY-T01 | Charge | One attempt to take the total of an order from a card |

## Requirements

### Charging

| ID | Requirement |
| --- | --- |
| <a id="PAY-001"></a>PAY-001 | An order is charged once, for its total ([CART-004]) |
| <a id="PAY-002"></a>PAY-002 | A charge that the card issuer declines leaves the order unpaid |

### Messages

| ID | When | Requirement |
| --- | --- | --- |
| <a id="PAY-003"></a>PAY-003 | The card is declined | The customer is told `Your card was declined` |
| <a id="PAY-004"></a>PAY-004 | The provider cannot be reached | The customer is told `Try again in a minute` |

## Must not

| ID | Must not |
| --- | --- |
| <a id="PAY-N01"></a>PAY-N01 | A card number is never stored ([SHOP-N02]) |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="PAY-S01"></a>PAY-S01 | An unpaid order | The customer pays twice in one second | One charge is made | [PAY-001] |

## Why

| Row | Why |
| --- | --- |
| [PAY-001] | A double charge has to be found and refunded by hand |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="PAY-Q01"></a>PAY-Q01 | Are refunds made from here? | No refund is built |

[CART-004]: ../cart/SPEC.md#CART-004
[PAY-001]: #PAY-001
[SHOP-N02]: ../SPEC.md#SHOP-N02
