---
key: MNG
references: [API, DASH, LINK, STAT]
---

# Management

How members create links and look after them. There are two ways in, an API for scripts and a dashboard for people, and this module holds what is true of both, so that neither can do something the other cannot.

## Modules

| Module | Covers |
| --- | --- |
| [API] | The HTTP interface for scripts and other systems |
| [DASH] | The web interface for people |

## Requirements

### Access

| ID | Requirement |
| --- | --- |
| <a id="MNG-001"></a>MNG-001 | Every management operation requires a member |
| <a id="MNG-002"></a>MNG-002 | Members sign in through the company's identity provider, which follows OpenID Connect Core 1.0 and is set when Hop is deployed |
| <a id="MNG-003"></a>MNG-003 | Any member can see every link |
| <a id="MNG-004"></a>MNG-004 | Only the owner of a link, or an admin, can change it |

### Operations

| ID | Operation | Who | Effect |
| --- | --- | --- | --- |
| <a id="MNG-005"></a>MNG-005 | Create a link | Any member | A new link, owned by that member, with the slug supplied or else a generated one ([LINK-018]), and with an expiry if one is supplied |
| <a id="MNG-006"></a>MNG-006 | Find links | Any member | The links whose slug or target contains a given text, newest first |
| <a id="MNG-007"></a>MNG-007 | See a link | Any member | Every field of the link, its state, and its visits per day ([STAT-001]) |
| <a id="MNG-008"></a>MNG-008 | Disable or enable a link | Its owner, or an admin | Sets or clears `disabled` |
| <a id="MNG-009"></a>MNG-009 | Set or clear expiry | Its owner, or an admin | Sets `expires_at` to a time in the future, or removes it |

| ID | Requirement |
| --- | --- |
| <a id="MNG-010"></a>MNG-010 | Each operation is available through both the API and the dashboard |
| <a id="MNG-011"></a>MNG-011 | An operation that would break a row of the Links module ([LINK]) is refused, and the refusal says which rule was broken in words that a member can act on |

### Records

| ID | Requirement |
| --- | --- |
| <a id="MNG-012"></a>MNG-012 | Every change made through an operation is recorded with the member who made it, the time, and each field changed with its old and new value |
| <a id="MNG-013"></a>MNG-013 | These records are kept for at least one year |

## Must not

| ID | Region | Hop must not |
| --- | --- | --- |
| <a id="MNG-N01"></a>MNG-N01 | Access | Keep passwords |
| <a id="MNG-N02"></a>MNG-N02 | Operations | Offer, through the API or the dashboard, an operation that changes a link and is not one of [MNG-005] to [MNG-009] |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="MNG-Q01"></a>MNG-Q01 | Do scripts need long-lived access tokens of their own? | The only credentials Hop accepts are those issued by the identity provider |
| <a id="MNG-Q02"></a>MNG-Q02 | How do admins read the records of changes ([MNG-012])? | The records are kept and nothing shows them |

[API]: api/SPEC.md
[DASH]: dashboard/SPEC.md
[LINK]: ../links/SPEC.md
[LINK-018]: ../links/SPEC.md#LINK-018
[MNG-005]: #MNG-005
[MNG-009]: #MNG-009
[MNG-012]: #MNG-012
[STAT-001]: ../analytics/SPEC.md#STAT-001
