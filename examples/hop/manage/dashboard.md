# Dashboard

The web interface, served at `/app/`, where members create links and look after them. Its users are not engineers and open it only a few times a month, so it must be usable without remembering how it works.

## Scope

### Covers

- What the dashboard offers
- What its first screen contains
- What it shows about a link

### Leaves

- The visual design
- The wording
- How the details of each control work

## What it offers

| ID | Requirement |
| --- | --- |
| <a id="DASHBOARD-every-operation"></a>DASHBOARD-every-operation | The dashboard offers every management operation: [MANAGE-create-link], [MANAGE-find-links], [MANAGE-see-link], [MANAGE-disable-enable] and [MANAGE-set-expiry] |
| <a id="DASHBOARD-create-form-fields"></a>DASHBOARD-create-form-fields | Creating a link asks for the target, and shows the fields for a slug and an expiry only when the member asks for them |
| <a id="DASHBOARD-copy-short-url"></a>DASHBOARD-copy-short-url | When a link has been created, its short URL ([HOP-short-url]) is shown, already selected, beside a single control that copies it |
| <a id="DASHBOARD-error-beside-field"></a>DASHBOARD-error-beside-field | A problem with what a member has typed is shown beside the field concerned, in plain words that say what to change |
| <a id="DASHBOARD-visits-shown"></a>DASHBOARD-visits-shown | The list shows each link's visits over the last seven days, and the page for one link shows its visits on each of the last 30 days ([STATS-visits-per-day]) |
| <a id="DASHBOARD-error-before-sending"></a>DASHBOARD-error-before-sending | A problem with what a member has typed is shown before the form is sent, wherever the rule can be checked in the browser |
| <a id="DASHBOARD-state-in-words"></a>DASHBOARD-state-in-words | The state of each link ([LINKS-disabled-state], [LINKS-expired-state], [LINKS-active-state]) is shown in words |
| <a id="DASHBOARD-widths"></a>DASHBOARD-widths | The dashboard can be used at any width from 360 to 1,920 CSS pixels |
| <a id="DASHBOARD-keyboard-only"></a>DASHBOARD-keyboard-only | The dashboard can be used with a keyboard alone |
| <a id="DASHBOARD-no-other-changes"></a>DASHBOARD-no-other-changes | The dashboard offers nothing that changes a link and is not a management operation ([MANAGE-no-other-changes]) |

Most links need only a target, and fields that are rarely used slow everyone down. This is the reason for [DASHBOARD-create-form-fields].

## The first screen

![A wireframe of the list of links, with four regions marked A to D](../assets/link-list.svg)

| ID | Requirement |
| --- | --- |
| <a id="DASHBOARD-link-list-first"></a>DASHBOARD-link-list-first | The first screen after signing in is the list of links, laid out as the wireframe [link-list.svg](../assets/link-list.svg) shows |
| <a id="DASHBOARD-wireframe-regions"></a>DASHBOARD-wireframe-regions | The wireframe `link-list.svg` binds in the four regions it marks A to D, in what each region holds, and in their order from top to bottom |
| <a id="DASHBOARD-wireframe-not-binding"></a>DASHBOARD-wireframe-not-binding | The proportions, typography, colours and sample wording of the wireframe `link-list.svg` bind nothing |

The wireframe fixes what is on the screen and in what order. Everything else about its appearance is the builder's choice.

## How it feels

| ID | Requirement |
| --- | --- |
| <a id="DASHBOARD-first-link-in-one-minute"></a>DASHBOARD-first-link-in-one-minute | A member ([HOP-member]) who has never seen the dashboard creates a first link and copies its short URL within one minute, without instructions |
| <a id="DASHBOARD-first-link-judge"></a>DASHBOARD-first-link-judge | A product owner judges [DASHBOARD-first-link-in-one-minute] by watching three members who are new to Hop ([HOP-human-judged-rows]) |
| <a id="DASHBOARD-fast-feedback"></a>DASHBOARD-fast-feedback | Every action shows its result within 100 milliseconds of the member acting |
| <a id="DASHBOARD-no-colour-only-state"></a>DASHBOARD-no-colour-only-state | The state of a link is never shown by colour alone |

Members open the dashboard only a few times a month, so nobody can be expected to remember how it works. This is the reason for [DASHBOARD-first-link-in-one-minute].

## References

- [Product](../product.md): [HOP-human-judged-rows], [HOP-member], [HOP-short-url]
- [Links](../links.md): [LINKS-active-state], [LINKS-disabled-state], [LINKS-expired-state]
- [Analytics](../stats.md): [STATS-visits-per-day]
- [Management](../manage.md): [MANAGE-create-link], [MANAGE-disable-enable], [MANAGE-find-links], [MANAGE-no-other-changes], [MANAGE-see-link], [MANAGE-set-expiry]

[DASHBOARD-create-form-fields]: #DASHBOARD-create-form-fields
[DASHBOARD-first-link-in-one-minute]: #DASHBOARD-first-link-in-one-minute
[HOP-human-judged-rows]: ../product.md#HOP-human-judged-rows
[HOP-member]: ../product.md#HOP-member
[HOP-short-url]: ../product.md#HOP-short-url
[LINKS-active-state]: ../links.md#LINKS-active-state
[LINKS-disabled-state]: ../links.md#LINKS-disabled-state
[LINKS-expired-state]: ../links.md#LINKS-expired-state
[MANAGE-create-link]: ../manage.md#MANAGE-create-link
[MANAGE-disable-enable]: ../manage.md#MANAGE-disable-enable
[MANAGE-find-links]: ../manage.md#MANAGE-find-links
[MANAGE-no-other-changes]: ../manage.md#MANAGE-no-other-changes
[MANAGE-see-link]: ../manage.md#MANAGE-see-link
[MANAGE-set-expiry]: ../manage.md#MANAGE-set-expiry
[STATS-visits-per-day]: ../stats.md#STATS-visits-per-day
