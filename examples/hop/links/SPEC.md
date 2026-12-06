---
key: LINKS
retired: [LINKS-012]
---

# Links

What a link is, and the rules every link obeys, whichever part of Hop creates or reads it. Slugs are printed on posters and packaging, where they cannot be changed afterwards, so their rules are exact.

## Scope

| This spec | What |
| --- | --- |
| Covers | The fields and states of a link, and which slugs and targets are accepted |
| Leaves | How a slug is generated, within [LINKS-019] to [LINKS-021] |

## Requirements

### Fields

| ID | Requirement |
| --- | --- |
| <a id="LINKS-001"></a>LINKS-001 | A link has a `slug`: text that identifies the link |
| <a id="LINKS-002"></a>LINKS-002 | A link has a `target`: the URL where visitors are sent |
| <a id="LINKS-003"></a>LINKS-003 | A link has an `owner`: the member who created the link |
| <a id="LINKS-004"></a>LINKS-004 | A link has a `created_at`: the time when the link was created |
| <a id="LINKS-005"></a>LINKS-005 | A link has an `expires_at`: the time when the link stops working, or nothing if it never does |
| <a id="LINKS-006"></a>LINKS-006 | A link has a `disabled`: yes or no, whether a member has switched the link off |
| <a id="LINKS-007"></a>LINKS-007 | A link has no field other than those of [LINKS-001] to [LINKS-006] |

### States

| ID | When | Requirement |
| --- | --- | --- |
| <a id="LINKS-008"></a>LINKS-008 | `disabled` is yes | The link is disabled |
| <a id="LINKS-009"></a>LINKS-009 | The link is not disabled, and has an `expires_at` that is not in the future | The link is expired |
| <a id="LINKS-010"></a>LINKS-010 | The link is neither disabled nor expired | The link is active |

### Slugs

| ID | Requirement |
| --- | --- |
| <a id="LINKS-011"></a>LINKS-011 | A slug is 3 to 32 characters long |
| <a id="LINKS-013"></a>LINKS-013 | A slug uses only the letters `a` to `z`, the digits `0` to `9` and the hyphen |
| <a id="LINKS-014"></a>LINKS-014 | A slug neither starts nor ends with a hyphen |
| <a id="LINKS-015"></a>LINKS-015 | A slug supplied in upper or mixed case is put into lower case before anything else is done with it |
| <a id="LINKS-016"></a>LINKS-016 | A slug listed in [reserved-slugs.txt](exhibits/reserved-slugs.txt), which has one slug to a line and is used exactly as it stands, is never given to a link |
| <a id="LINKS-017"></a>LINKS-017 | A slug, once given to a link, is never given to another |
| <a id="LINKS-018"></a>LINKS-018 | When a member supplies no slug, Hop generates one |
| <a id="LINKS-019"></a>LINKS-019 | A generated slug is 6 to 8 characters long |
| <a id="LINKS-020"></a>LINKS-020 | A generated slug contains no hyphen and none of the characters `0`, `o`, `1` and `l` |
| <a id="LINKS-021"></a>LINKS-021 | Someone who knows every slug generated so far has less than one chance in a million of guessing the next at a single attempt |

### Targets

| ID | Requirement |
| --- | --- |
| <a id="LINKS-022"></a>LINKS-022 | A target is a URI, as RFC 3986 defines one, with the scheme `http` or `https` and a host |
| <a id="LINKS-023"></a>LINKS-023 | A target is at most 2,048 characters long |
| <a id="LINKS-024"></a>LINKS-024 | A target is stored, and later served, exactly as the member supplied it, apart from the removal of white space around it |
| <a id="LINKS-025"></a>LINKS-025 | A target whose host is the host of the base URL, compared without regard to case, is refused |
| <a id="LINKS-026"></a>LINKS-026 | A target whose host is `localhost`, in any mix of case, is refused |
| <a id="LINKS-027"></a>LINKS-027 | A target whose host is a literal IP address in `127.0.0.0/8`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `fc00::/7` or `fe80::/10` is refused |
| <a id="LINKS-028"></a>LINKS-028 | With the base URL `https://go.example.com`, each row of [target-cases.csv](exhibits/target-cases.csv) holds: the `input` is accepted or refused as `outcome` says, and stored as `stored` gives it |
| <a id="LINKS-029"></a>LINKS-029 | The `rule` column of `target-cases.csv` names the row that each case illustrates, and binds nothing |

## Must not

| ID | Must not |
| --- | --- |
| <a id="LINKS-N01"></a>LINKS-N01 | A link is never deleted |
| <a id="LINKS-N02"></a>LINKS-N02 | The slug of a link never changes |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="LINKS-S01"></a>LINKS-S01 | No link with the slug `spring-sale` | A member supplies the slug `Spring-Sale` | The link has the slug `spring-sale` | [LINKS-015] |
| <a id="LINKS-S02"></a>LINKS-S02 | A link that was disabled after its `expires_at` passed | A member enables it | The link is expired | [LINKS-009] |

## Why

| Row | Why |
| --- | --- |
| [LINKS-017], [LINKS-N01] | A short URL that is already in print keeps its target or stops working, and never leads somewhere else |
| [LINKS-020] | A generated slug is read aloud and typed in from print, where these characters are mistaken for each other |
| [LINKS-025] | A target on Hop's own host would redirect in a loop |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="LINKS-Q01"></a>LINKS-Q01 | Can a member change the target of an existing link? | A target cannot be changed once its link has been created |

[LINKS-001]: #LINKS-001
[LINKS-006]: #LINKS-006
[LINKS-009]: #LINKS-009
[LINKS-015]: #LINKS-015
[LINKS-017]: #LINKS-017
[LINKS-019]: #LINKS-019
[LINKS-020]: #LINKS-020
[LINKS-021]: #LINKS-021
[LINKS-025]: #LINKS-025
[LINKS-N01]: #LINKS-N01
