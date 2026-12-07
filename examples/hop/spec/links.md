# Links

What a link is, and the rules every link obeys, whichever part of Hop creates or reads it. Slugs are printed on posters and packaging, where they cannot be changed afterwards, so their rules are exact.

## Scope

### Covers

- The fields and states of a link
- Which slugs and targets are accepted

### Leaves

- How a link is stored

## Fields

| ID | Requirement |
| --- | --- |
| <a id="LINKS-slug-field"></a>LINKS-slug-field | A link ([HOP-link]) has a `slug`: the slug ([HOP-slug]) of the link |
| <a id="LINKS-target-field"></a>LINKS-target-field | A link has a `target`: the target ([HOP-target]) of the link |
| <a id="LINKS-owner-field"></a>LINKS-owner-field | A link has an `owner`: the member ([HOP-member]) who created the link |
| <a id="LINKS-created-at-field"></a>LINKS-created-at-field | A link has a `created_at`: the time when the link was created |
| <a id="LINKS-expires-at-field"></a>LINKS-expires-at-field | A link has an `expires_at`: the time when the link stops working, or nothing if it never does |
| <a id="LINKS-disabled-field"></a>LINKS-disabled-field | A link has a `disabled`: yes or no, whether a member has switched the link off |
| <a id="LINKS-no-other-fields"></a>LINKS-no-other-fields | A link has no field other than `slug`, `target`, `owner`, `created_at`, `expires_at` and `disabled` |

## States

A link is in exactly one of three states, which follow from two of its fields:

| `disabled` | `expires_at` | State |
| --- | --- | --- |
| yes | anything | Disabled |
| no | a time that is not in the future | Expired |
| no | nothing, or a time in the future | Active |

A member disables or enables a link, and sets or clears its expiry. A link also expires when its `expires_at` passes. No link leaves these three states, because a link is never deleted ([LINKS-never-deleted]).

```mermaid
stateDiagram-v2
    Active --> Expired: expires_at passes
    Expired --> Active: expiry set to a later time, or cleared
    Active --> Disabled: disabled by a member
    Expired --> Disabled: disabled by a member
    Disabled --> Active: enabled, with no expires_at or one in the future
    Disabled --> Expired: enabled, after expires_at has passed
```

| ID | Requirement |
| --- | --- |
| <a id="LINKS-disabled-state"></a>LINKS-disabled-state | When `disabled` is yes, the link is disabled |
| <a id="LINKS-expired-state"></a>LINKS-expired-state | When the link is not disabled, and has an `expires_at` that is not in the future, the link is expired |
| <a id="LINKS-active-state"></a>LINKS-active-state | When the link is neither disabled nor expired, the link is active |
| <a id="LINKS-enable-after-expiry"></a>LINKS-enable-after-expiry | When a member enables a link that was disabled, after its `expires_at` has passed, the link is expired ([LINKS-expired-state]) |

## Slugs

| ID | Requirement |
| --- | --- |
| <a id="LINKS-slug-length"></a>LINKS-slug-length | A slug ([HOP-slug]) is 3 to 32 characters long |
| <a id="LINKS-slug-characters"></a>LINKS-slug-characters | A slug uses only the letters `a` to `z`, the digits `0` to `9` and the hyphen |
| <a id="LINKS-slug-hyphens"></a>LINKS-slug-hyphens | A slug neither starts nor ends with a hyphen |
| <a id="LINKS-slug-lower-case"></a>LINKS-slug-lower-case | A slug supplied in upper or mixed case is put into lower case before anything else is done with it |
| <a id="LINKS-reserved-slugs"></a>LINKS-reserved-slugs | A slug listed in [reserved-slugs.txt](assets/reserved-slugs.txt), which has one slug to a line and is used exactly as it stands, is never given to a link |
| <a id="LINKS-slug-unique"></a>LINKS-slug-unique | A slug, once given to a link, is never given to another |
| <a id="LINKS-slug-never-changes"></a>LINKS-slug-never-changes | The slug of a link never changes |
| <a id="LINKS-mixed-case-slug"></a>LINKS-mixed-case-slug | When no link has the slug `spring-sale`, and a member supplies the slug `Spring-Sale`, the link has the slug `spring-sale` ([LINKS-slug-lower-case]) |

A short URL ([HOP-short-url]) that is already in print keeps its target or stops working, and never leads somewhere else. This is the reason for [LINKS-slug-unique] and [LINKS-never-deleted].

## Generated slugs

A member who does not care what the slug is supplies none, and Hop makes one up.

| ID | Requirement |
| --- | --- |
| <a id="LINKS-generated-slug"></a>LINKS-generated-slug | When a member supplies no slug, Hop generates one |
| <a id="LINKS-generated-slug-length"></a>LINKS-generated-slug-length | A generated slug is 6 to 8 characters long |
| <a id="LINKS-generated-slug-characters"></a>LINKS-generated-slug-characters | A generated slug contains no hyphen and none of the characters `0`, `o`, `1` and `l` |
| <a id="LINKS-generated-slug-unguessable"></a>LINKS-generated-slug-unguessable | Someone who knows every slug generated so far has less than one chance in a million of guessing the next at a single attempt |

A generated slug is read aloud and typed in from print, where these characters are mistaken for each other. This is the reason for [LINKS-generated-slug-characters].

### Scope

#### Covers

- The length and the characters of a generated slug
- How hard a generated slug is to guess

#### Leaves

- How a slug is generated

## Targets

| ID | Requirement |
| --- | --- |
| <a id="LINKS-target-is-http-url"></a>LINKS-target-is-http-url | A target ([HOP-target]) is a URI, as RFC 3986 defines one, with the scheme `http` or `https` and a host |
| <a id="LINKS-target-length"></a>LINKS-target-length | A target is at most 2,048 characters long |
| <a id="LINKS-target-stored-as-given"></a>LINKS-target-stored-as-given | A target is stored, and later served, exactly as the member supplied it, apart from the removal of white space around it |
| <a id="LINKS-target-not-hop"></a>LINKS-target-not-hop | A target whose host is the host of the base URL ([HOP-base-url]), compared without regard to case, is refused |
| <a id="LINKS-target-not-localhost"></a>LINKS-target-not-localhost | A target whose host is `localhost`, in any mix of case, is refused |
| <a id="LINKS-target-not-private-ip"></a>LINKS-target-not-private-ip | A target whose host is a literal IP address in `127.0.0.0/8`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `fc00::/7` or `fe80::/10` is refused |
| <a id="LINKS-target-cases"></a>LINKS-target-cases | With the base URL `https://go.example.com`, each row of [target-cases.csv](assets/target-cases.csv) holds: the `input` is accepted or refused as `outcome` says, and stored as `stored` gives it |
| <a id="LINKS-target-cases-rule-column"></a>LINKS-target-cases-rule-column | The `rule` column of `target-cases.csv` names the row that each case illustrates, and binds nothing |

A target on Hop's own host would redirect in a loop. This is the reason for [LINKS-target-not-hop].

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="LINKS-change-target"></a>LINKS-change-target | Can a member change the target of an existing link? | A target cannot be changed once its link has been created |

## Lifetime

| ID | Requirement |
| --- | --- |
| <a id="LINKS-never-deleted"></a>LINKS-never-deleted | A link is never deleted |


## References

- [Product](product.md): [HOP-base-url], [HOP-link], [HOP-member], [HOP-short-url], [HOP-slug], [HOP-target]

[HOP-base-url]: product.md#HOP-base-url
[HOP-link]: product.md#HOP-link
[HOP-member]: product.md#HOP-member
[HOP-short-url]: product.md#HOP-short-url
[HOP-slug]: product.md#HOP-slug
[HOP-target]: product.md#HOP-target
