---
key: MNG
uses: [LINK, STAT]
---

# Management

How members create links and look after them. There are two ways in — an [API](api/SPEC.md) for scripts and a [dashboard](dashboard/SPEC.md) for people — and this module holds what is true of both, so that neither can do something the other cannot.

## Who may do what

- **MNG-001** Every management operation requires a member. Members sign in through the company's identity provider, which follows OpenID Connect Core 1.0 and is set when Hop is deployed. Hop keeps no passwords.
- **MNG-002** Any member can see every link. Only the owner of a link, or an admin, can change it.
- **MNG-003** TBD: whether scripts need long-lived access tokens of their own. Until this is decided, the only credentials Hop accepts are those issued by the identity provider.

## What can be done

### MNG-010 Operations

These are the management operations. Each is available both through the API and through the dashboard, and neither offers an operation that is not listed here.

| ID | Operation | Who | Effect |
| --- | --- | --- | --- |
| **MNG-010.1** | Create a link | Any member | A new link, owned by that member, with the slug supplied or else a generated one (LINK-014), and optionally a time of expiry. |
| **MNG-010.2** | Find links | Any member | The links whose slug or target contains a given text, newest first. |
| **MNG-010.3** | See a link | Any member | Every field of the link (LINK-001), its state (LINK-002), and its visits per day (STAT-001). |
| **MNG-010.4** | Disable or enable a link | Its owner, or an admin | Sets or clears `disabled`. |
| **MNG-010.5** | Set or clear expiry | Its owner, or an admin | Sets `expires_at` to a time in the future, or removes it. |

- **MNG-011** An operation that would break a rule of [Links](../links/SPEC.md) is refused, and the refusal says which rule was broken in words that a member can act on.
- **MNG-012** Every change made through a management operation is recorded with the member who made it, the time, and each field changed with its old and new value. These records are kept for at least one year.
- **MNG-013** TBD: how admins read these records. Until this is decided, the records are kept and nothing shows them.
