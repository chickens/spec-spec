---
key: LINK
latitude: closed
retired: [LINK-012]
---

# Links

What a link is, and the rules every link obeys, whichever part of Hop creates or reads it. These rules are closed: slugs end up in print, where they cannot be recalled, so nothing about them is left to chance.

## The link

### LINK-001 Fields

A link has exactly these fields.

| Field | Type | Meaning |
| --- | --- | --- |
| `slug` | text | Identifies the link (LINK-010). Never changes. |
| `target` | URL | Where visitors are sent (LINK-020). |
| `owner` | member | The member who created the link. |
| `created_at` | time | When the link was created. |
| `expires_at` | time, or nothing | When the link stops working, if it ever does. |
| `disabled` | yes or no | Whether a member has switched the link off. |

- **LINK-002** A link is in exactly one *state*. It is *disabled* if its `disabled` field is set; otherwise *expired* if it has an `expires_at` that is not in the future; otherwise *active*.
- **LINK-003** Links are never deleted, and a slug, once given to a link, is never given to another.

  Rationale: a short URL printed on a poster has to go on meaning what it meant, or mean nothing.

```mermaid
stateDiagram-v2
    [*] --> active : created
    active --> disabled : a member disables it
    expired --> disabled : a member disables it
    disabled --> active : a member enables it
    disabled --> expired : enabled after expires_at has passed
    active --> expired : expires_at passes
    expired --> active : expiry moved or cleared
```

## Slugs

- **LINK-010** A slug is 3 to 32 characters long, uses only the letters `a` to `z`, the digits `0` to `9` and the hyphen, and neither starts nor ends with a hyphen.
- **LINK-011** Slugs are compared without regard to case: a slug supplied in upper or mixed case is put into lower case before anything else is done with it.
- **LINK-013** The slugs listed in [reserved-slugs.txt](exhibits/reserved-slugs.txt), one to a line, are reserved and are never given to a link. The list is used exactly as it stands.
- **LINK-014** When a member does not supply a slug, Hop generates one. How it is generated is the implementer's choice, within these limits.
  - **LINK-014.1** A generated slug is 6 to 8 characters long.
  - **LINK-014.2** A generated slug contains no hyphen and none of the characters `0`, `o`, `1` and `l`, so that it can be read aloud and copied from print without mistakes.
  - **LINK-014.3** Someone who knows every slug generated so far has less than one chance in a million of guessing the next at a single attempt.

## Targets

- **LINK-020** A target is a URI, as RFC 3986 defines one, with the scheme `http` or `https` and a host, and is at most 2,048 characters long.
- **LINK-021** A target is stored, and later served, exactly as the member supplied it, apart from the removal of white space around it.
- **LINK-022** A target whose host is the host of the base URL, compared without regard to case, is refused: it could only make a loop.
- **LINK-023** A target is refused if its host is `localhost`, in any mix of case, or a literal IP address in one of exactly these ranges: `127.0.0.0/8`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `fc00::/7`, `fe80::/10`.
- **LINK-024** The outcomes in [target-cases.csv](exhibits/target-cases.csv) hold. For each row, a target equal to the `input` column is accepted or refused as the `outcome` column says, and when accepted is stored as the `stored` column gives it. The base URL in these cases is `https://go.example.com`. The `rule` column names the statement each row illustrates and does not bind; the rows are instances of LINK-020, LINK-021, LINK-022 and LINK-023, and do not replace them.

## Not decided

- **LINK-030** TBD: whether a member may change the target of an existing link. Until this is decided, a target cannot be changed once its link has been created.
