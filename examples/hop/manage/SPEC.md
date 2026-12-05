---
key: MANAGE
references: [API, DASHBOARD, LINKS, STATS]
---

# Management

How members create links and look after them. There are two ways in, an API for scripts and a dashboard for people, and this module holds what is true of both, so that neither can do something the other cannot.

## Modules

| Module | About |
| --- | --- |
| [API] | The HTTP interface for scripts and other systems |
| [DASHBOARD] | The web interface for people |

## Requirements

### Access

| ID | Requirement |
| --- | --- |
| <a id="MANAGE-001"></a>MANAGE-001 | Every management operation requires a member |
| <a id="MANAGE-002"></a>MANAGE-002 | Members sign in through the company's identity provider, which follows OpenID Connect Core 1.0 and is set when Hop is deployed |
| <a id="MANAGE-003"></a>MANAGE-003 | Any member can see every link |
| <a id="MANAGE-004"></a>MANAGE-004 | Only the owner of a link, or an admin, can change it |

### Operations

| ID | Requirement |
| --- | --- |
| <a id="MANAGE-005"></a>MANAGE-005 | Any member can create a link: a new link, owned by that member, with the slug supplied or else a generated one ([LINKS-018]), and with an expiry if one is supplied |
| <a id="MANAGE-006"></a>MANAGE-006 | Any member can find links: the links whose slug or target contains a given text, newest first |
| <a id="MANAGE-007"></a>MANAGE-007 | Any member can see a link: every field of the link, its state, and its visits per day ([STATS-001]) |
| <a id="MANAGE-008"></a>MANAGE-008 | The owner of a link, or an admin, can disable or enable it, which sets or clears `disabled` |
| <a id="MANAGE-009"></a>MANAGE-009 | The owner of a link, or an admin, can set or clear its expiry, which sets `expires_at` to a time in the future or removes it |
| <a id="MANAGE-010"></a>MANAGE-010 | Each operation is available through both the API and the dashboard |
| <a id="MANAGE-011"></a>MANAGE-011 | An operation that would break a row of the Links module ([LINKS]) is refused, and the refusal says which rule was broken in words that a member can act on |

### Records

| ID | Requirement |
| --- | --- |
| <a id="MANAGE-012"></a>MANAGE-012 | Every change made through an operation is recorded with the member who made it, the time, and each field changed with its old and new value |
| <a id="MANAGE-013"></a>MANAGE-013 | The records of [MANAGE-012] are kept for at least one year |

## Must not

| ID | Must not |
| --- | --- |
| <a id="MANAGE-N01"></a>MANAGE-N01 | Hop keeps no passwords |
| <a id="MANAGE-N02"></a>MANAGE-N02 | Neither the API nor the dashboard offers an operation that changes a link and is not one of [MANAGE-005] to [MANAGE-009] |

## Why

| Row | Why |
| --- | --- |
| [MANAGE-010], [MANAGE-N02] | With one list of operations, neither way in can do something that the other cannot |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="MANAGE-Q01"></a>MANAGE-Q01 | Do scripts need long-lived access tokens of their own? | The only credentials Hop accepts are those issued by the identity provider |
| <a id="MANAGE-Q02"></a>MANAGE-Q02 | How do admins read the records of changes ([MANAGE-012])? | The records are kept and nothing shows them |

[API]: api/SPEC.md
[DASHBOARD]: dashboard/SPEC.md
[LINKS]: ../links/SPEC.md
[LINKS-018]: ../links/SPEC.md#LINKS-018
[MANAGE-005]: #MANAGE-005
[MANAGE-009]: #MANAGE-009
[MANAGE-010]: #MANAGE-010
[MANAGE-012]: #MANAGE-012
[MANAGE-N02]: #MANAGE-N02
[STATS-001]: ../stats/SPEC.md#STATS-001
