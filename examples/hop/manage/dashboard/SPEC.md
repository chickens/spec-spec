---
key: DASH
references: [MNG, STAT, LINK, HOP]
---

# Dashboard

The web interface, served at `/app/`, where members create links and look after them. Its users are not engineers and open it only a few times a month, so it has to be obvious every time: a quiet, plain tool that nobody has to learn twice.

## Scope

| This spec | What |
| --- | --- |
| Decides | What the dashboard offers, what its first screen contains, and what it shows about a link |
| Leaves | The visual design, the wording, and how the details of each control work |

## Requirements

### What it offers

| ID | Requirement |
| --- | --- |
| <a id="DASH-001"></a>DASH-001 | The dashboard offers every management operation ([MNG-005] to [MNG-009]) |
| <a id="DASH-002"></a>DASH-002 | The first screen after signing in is the list of links, laid out as the wireframe [link-list.svg](exhibits/link-list.svg) shows |
| <a id="DASH-014"></a>DASH-014 | The wireframe binds in the four regions it marks A to D, in what each region holds, and in their order from top to bottom |
| <a id="DASH-003"></a>DASH-003 | The proportions, typography, colours and sample wording of the wireframe bind nothing |
| <a id="DASH-004"></a>DASH-004 | Creating a link asks for the target, and shows the fields for a slug and an expiry only when the member asks for them |
| <a id="DASH-005"></a>DASH-005 | When a link has been created, its short URL is shown, already selected, beside a single control that copies it |
| <a id="DASH-006"></a>DASH-006 | A problem with what a member has typed is shown beside the field concerned, in plain words that say what to change |
| <a id="DASH-007"></a>DASH-007 | The list shows each link's visits over the last seven days, and the page for one link shows its visits on each of the last 30 days ([STAT-001]) |
| <a id="DASH-008"></a>DASH-008 | A problem is shown before the form is sent, wherever the rule can be checked in the browser |
| <a id="DASH-009"></a>DASH-009 | The state of each link ([LINK-008] to [LINK-010]) is shown in words |
| <a id="DASH-010"></a>DASH-010 | The dashboard can be used at any width from 360 to 1,920 CSS pixels |
| <a id="DASH-011"></a>DASH-011 | The dashboard can be used with a keyboard alone |

### How it feels

| ID | Requirement |
| --- | --- |
| <a id="DASH-012"></a>DASH-012 | A member who has never seen the dashboard creates a first link and copies its short URL within one minute, without instructions |
| <a id="DASH-015"></a>DASH-015 | A product owner judges [DASH-012] by watching three members who are new to Hop ([HOP-021]) |
| <a id="DASH-013"></a>DASH-013 | Every action shows its result within 100 milliseconds of the member acting |

## Must not

| ID | Region | The dashboard must not |
| --- | --- | --- |
| <a id="DASH-N01"></a>DASH-N01 | What it offers | Offer anything that changes a link and is not a management operation ([MNG-N02]) |
| <a id="DASH-N02"></a>DASH-N02 | What it offers | Show the state of a link by colour alone |

## Open questions

None

[DASH-012]: #DASH-012
[HOP-021]: ../../SPEC.md#HOP-021
[LINK-008]: ../../links/SPEC.md#LINK-008
[LINK-010]: ../../links/SPEC.md#LINK-010
[MNG-005]: ../SPEC.md#MNG-005
[MNG-009]: ../SPEC.md#MNG-009
[MNG-N02]: ../SPEC.md#MNG-N02
[STAT-001]: ../../analytics/SPEC.md#STAT-001
