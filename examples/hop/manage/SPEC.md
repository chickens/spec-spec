---
key: MANAGE
references: [API, DASHBOARD, LINKS, STATS]
---

# Management

How members create links and look after them. There are two interfaces, an API for scripts and a dashboard for people. This module holds what applies to both, so that they offer the same operations.

## Modules

| Module | About |
| --- | --- |
| [API] | The HTTP interface for scripts and other systems |
| [DASHBOARD] | The web interface for people |

## Requirements

### Access

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="MANAGE-member-required"></a>MANAGE-member-required | | Every management operation requires a member | |
| <a id="MANAGE-sign-in"></a>MANAGE-sign-in | | Members sign in through the company's identity provider, which follows OpenID Connect Core 1.0 and is set when Hop is deployed | |
| <a id="MANAGE-members-see-all"></a>MANAGE-members-see-all | | Any member can see every link | |
| <a id="MANAGE-owner-or-admin-changes"></a>MANAGE-owner-or-admin-changes | | Only the owner of a link, or an admin, can change it | |
| <a id="MANAGE-no-passwords"></a>MANAGE-no-passwords | | Hop keeps no passwords | |

### Operations

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="MANAGE-create-link"></a>MANAGE-create-link | | Any member can create a link: a new link, owned by that member, with the slug supplied or else a generated one ([LINKS-generated-slug]), and with an expiry if one is supplied | |
| <a id="MANAGE-find-links"></a>MANAGE-find-links | | Any member can find links: the links whose slug or target contains a given text, newest first | |
| <a id="MANAGE-see-link"></a>MANAGE-see-link | | Any member can see a link: every field of the link, its state, and its visits per day ([STATS-visits-per-day]) | |
| <a id="MANAGE-disable-enable"></a>MANAGE-disable-enable | | The owner of a link, or an admin, can disable or enable it, which sets or clears `disabled` | |
| <a id="MANAGE-set-expiry"></a>MANAGE-set-expiry | | The owner of a link, or an admin, can set or clear its expiry, which sets `expires_at` to a time in the future or removes it | |
| <a id="MANAGE-both-interfaces"></a>MANAGE-both-interfaces | | Each operation is available through both the API and the dashboard | |
| <a id="MANAGE-refusal-names-row"></a>MANAGE-refusal-names-row | | An operation that would break a row of the Links module ([LINKS]) is refused, and the refusal says which rule was broken in words that a member can act on | |
| <a id="MANAGE-no-other-changes"></a>MANAGE-no-other-changes | | Neither the API nor the dashboard offers an operation that changes a link other than [MANAGE-create-link], [MANAGE-disable-enable] and [MANAGE-set-expiry] | |

### Records

| ID | When | Requirement | Example of |
| --- | --- | --- | --- |
| <a id="MANAGE-change-records"></a>MANAGE-change-records | | Every change made through an operation is recorded with the member who made it, the time, and each field changed with its old and new value | |
| <a id="MANAGE-records-kept-one-year"></a>MANAGE-records-kept-one-year | | The records of [MANAGE-change-records] are kept for at least one year | |

## Why

| Row | Why |
| --- | --- |
| [MANAGE-both-interfaces], [MANAGE-no-other-changes] | One list of operations keeps the API and the dashboard able to do the same things |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="MANAGE-script-tokens"></a>MANAGE-script-tokens | Do scripts need long-lived access tokens of their own? | The only credentials Hop accepts are those issued by the identity provider |
| <a id="MANAGE-reading-change-records"></a>MANAGE-reading-change-records | How do admins read the records of changes ([MANAGE-change-records])? | The records are kept and nothing shows them |

[API]: api/SPEC.md
[DASHBOARD]: dashboard/SPEC.md
[LINKS]: ../links/SPEC.md
[LINKS-generated-slug]: ../links/SPEC.md#LINKS-generated-slug
[MANAGE-both-interfaces]: #MANAGE-both-interfaces
[MANAGE-change-records]: #MANAGE-change-records
[MANAGE-create-link]: #MANAGE-create-link
[MANAGE-disable-enable]: #MANAGE-disable-enable
[MANAGE-no-other-changes]: #MANAGE-no-other-changes
[MANAGE-set-expiry]: #MANAGE-set-expiry
[STATS-visits-per-day]: ../stats/SPEC.md#STATS-visits-per-day
