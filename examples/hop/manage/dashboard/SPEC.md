---
key: DASHBOARD
references: [MANAGE, STATS, LINKS, HOP]
---

# Dashboard

The web interface, served at `/app/`, where members create links and look after them. Its users are not engineers and open it only a few times a month, so it has to be obvious every time: a quiet, plain tool that nobody has to learn twice.

## Scope

| This spec | What |
| --- | --- |
| Covers | What the dashboard offers, what its first screen contains, and what it shows about a link |
| Leaves | The visual design, the wording, and how the details of each control work |

## Requirements

### What it offers

| ID | Requirement |
| --- | --- |
| <a id="DASHBOARD-001"></a>DASHBOARD-001 | The dashboard offers every management operation ([MANAGE-005] to [MANAGE-009]) |
| <a id="DASHBOARD-002"></a>DASHBOARD-002 | The first screen after signing in is the list of links, laid out as the wireframe [link-list.svg](exhibits/link-list.svg) shows |
| <a id="DASHBOARD-014"></a>DASHBOARD-014 | The wireframe `link-list.svg` binds in the four regions it marks A to D, in what each region holds, and in their order from top to bottom |
| <a id="DASHBOARD-003"></a>DASHBOARD-003 | The proportions, typography, colours and sample wording of the wireframe `link-list.svg` bind nothing |
| <a id="DASHBOARD-004"></a>DASHBOARD-004 | Creating a link asks for the target, and shows the fields for a slug and an expiry only when the member asks for them |
| <a id="DASHBOARD-005"></a>DASHBOARD-005 | When a link has been created, its short URL is shown, already selected, beside a single control that copies it |
| <a id="DASHBOARD-006"></a>DASHBOARD-006 | A problem with what a member has typed is shown beside the field concerned, in plain words that say what to change |
| <a id="DASHBOARD-007"></a>DASHBOARD-007 | The list shows each link's visits over the last seven days, and the page for one link shows its visits on each of the last 30 days ([STATS-001]) |
| <a id="DASHBOARD-008"></a>DASHBOARD-008 | A problem with what a member has typed is shown before the form is sent, wherever the rule can be checked in the browser |
| <a id="DASHBOARD-009"></a>DASHBOARD-009 | The state of each link ([LINKS-008] to [LINKS-010]) is shown in words |
| <a id="DASHBOARD-010"></a>DASHBOARD-010 | The dashboard can be used at any width from 360 to 1,920 CSS pixels |
| <a id="DASHBOARD-011"></a>DASHBOARD-011 | The dashboard can be used with a keyboard alone |

### How it feels

| ID | Requirement |
| --- | --- |
| <a id="DASHBOARD-012"></a>DASHBOARD-012 | A member who has never seen the dashboard creates a first link and copies its short URL within one minute, without instructions |
| <a id="DASHBOARD-015"></a>DASHBOARD-015 | A product owner judges [DASHBOARD-012] by watching three members who are new to Hop ([HOP-021]) |
| <a id="DASHBOARD-013"></a>DASHBOARD-013 | Every action shows its result within 100 milliseconds of the member acting |

## Must not

| ID | Must not |
| --- | --- |
| <a id="DASHBOARD-N01"></a>DASHBOARD-N01 | The dashboard offers nothing that changes a link and is not a management operation ([MANAGE-N02]) |
| <a id="DASHBOARD-N02"></a>DASHBOARD-N02 | The state of a link is never shown by colour alone |

## Why

| Row | Why |
| --- | --- |
| [DASHBOARD-012] | Members open the dashboard only a few times a month, so nobody can be expected to remember how it works |
| [DASHBOARD-004] | Most links need only a target, and fields that are rarely used slow everyone down |

## Open questions

None

[DASHBOARD-004]: #DASHBOARD-004
[DASHBOARD-012]: #DASHBOARD-012
[HOP-021]: ../../SPEC.md#HOP-021
[LINKS-008]: ../../links/SPEC.md#LINKS-008
[LINKS-010]: ../../links/SPEC.md#LINKS-010
[MANAGE-005]: ../SPEC.md#MANAGE-005
[MANAGE-009]: ../SPEC.md#MANAGE-009
[MANAGE-N02]: ../SPEC.md#MANAGE-N02
[STATS-001]: ../../stats/SPEC.md#STATS-001
