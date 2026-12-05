---
key: LINK
retired: [LINK-012]
---

# Links

What a link is, and the rules every link obeys, whichever part of Hop creates or reads it. Slugs end up in print, where they cannot be recalled, so nothing about them is left to chance.

## Scope

| This spec | What |
| --- | --- |
| Covers | The fields and states of a link, and which slugs and targets are accepted |
| Leaves | How a slug is generated, within [LINK-019] to [LINK-021] |

## Requirements

### Fields

| ID | Requirement |
| --- | --- |
| <a id="LINK-001"></a>LINK-001 | A link has a `slug`: text that identifies the link |
| <a id="LINK-002"></a>LINK-002 | A link has a `target`: the URL where visitors are sent |
| <a id="LINK-003"></a>LINK-003 | A link has an `owner`: the member who created the link |
| <a id="LINK-004"></a>LINK-004 | A link has a `created_at`: the time when the link was created |
| <a id="LINK-005"></a>LINK-005 | A link has an `expires_at`: the time when the link stops working, or nothing if it never does |
| <a id="LINK-006"></a>LINK-006 | A link has a `disabled`: yes or no, whether a member has switched the link off |
| <a id="LINK-007"></a>LINK-007 | A link has no field other than those of [LINK-001] to [LINK-006] |

### States

| ID | When | Requirement |
| --- | --- | --- |
| <a id="LINK-008"></a>LINK-008 | `disabled` is yes | The link is disabled |
| <a id="LINK-009"></a>LINK-009 | The link is not disabled, and has an `expires_at` that is not in the future | The link is expired |
| <a id="LINK-010"></a>LINK-010 | The link is neither disabled nor expired | The link is active |

### Slugs

| ID | Requirement |
| --- | --- |
| <a id="LINK-011"></a>LINK-011 | A slug is 3 to 32 characters long |
| <a id="LINK-013"></a>LINK-013 | A slug uses only the letters `a` to `z`, the digits `0` to `9` and the hyphen |
| <a id="LINK-014"></a>LINK-014 | A slug neither starts nor ends with a hyphen |
| <a id="LINK-015"></a>LINK-015 | A slug supplied in upper or mixed case is put into lower case before anything else is done with it |
| <a id="LINK-016"></a>LINK-016 | A slug listed in [reserved-slugs.txt](exhibits/reserved-slugs.txt), which has one slug to a line and is used exactly as it stands, is never given to a link |
| <a id="LINK-017"></a>LINK-017 | A slug, once given to a link, is never given to another |
| <a id="LINK-018"></a>LINK-018 | When a member supplies no slug, Hop generates one |
| <a id="LINK-019"></a>LINK-019 | A generated slug is 6 to 8 characters long |
| <a id="LINK-020"></a>LINK-020 | A generated slug contains no hyphen and none of the characters `0`, `o`, `1` and `l` |
| <a id="LINK-021"></a>LINK-021 | Someone who knows every slug generated so far has less than one chance in a million of guessing the next at a single attempt |

### Targets

| ID | Requirement |
| --- | --- |
| <a id="LINK-022"></a>LINK-022 | A target is a URI, as RFC 3986 defines one, with the scheme `http` or `https` and a host |
| <a id="LINK-023"></a>LINK-023 | A target is at most 2,048 characters long |
| <a id="LINK-024"></a>LINK-024 | A target is stored, and later served, exactly as the member supplied it, apart from the removal of white space around it |
| <a id="LINK-025"></a>LINK-025 | A target whose host is the host of the base URL, compared without regard to case, is refused |
| <a id="LINK-026"></a>LINK-026 | A target whose host is `localhost`, in any mix of case, is refused |
| <a id="LINK-027"></a>LINK-027 | A target whose host is a literal IP address in `127.0.0.0/8`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `fc00::/7` or `fe80::/10` is refused |
| <a id="LINK-028"></a>LINK-028 | With the base URL `https://go.example.com`, each row of [target-cases.csv](exhibits/target-cases.csv) holds: the `input` is accepted or refused as `outcome` says, and stored as `stored` gives it |
| <a id="LINK-029"></a>LINK-029 | The `rule` column of that file names the row that each case illustrates, and binds nothing |

## Must not

| ID | Region | Must not |
| --- | --- | --- |
| <a id="LINK-N01"></a>LINK-N01 | Fields | Delete a link |
| <a id="LINK-N02"></a>LINK-N02 | Slugs | Change the slug of a link |

## Scenarios

| ID | Given | When | Expected | Exercises |
| --- | --- | --- | --- | --- |
| <a id="LINK-S01"></a>LINK-S01 | No link with the slug `spring-sale` | A member supplies the slug `Spring-Sale` | The link has the slug `spring-sale` | [LINK-015] |
| <a id="LINK-S02"></a>LINK-S02 | A link that was disabled after its `expires_at` passed | A member enables it | The link is expired | [LINK-009] |

## Open questions

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="LINK-Q01"></a>LINK-Q01 | Can a member change the target of an existing link? | A target cannot be changed once its link has been created |

[LINK-001]: #LINK-001
[LINK-006]: #LINK-006
[LINK-009]: #LINK-009
[LINK-015]: #LINK-015
[LINK-019]: #LINK-019
[LINK-021]: #LINK-021
