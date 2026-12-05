---
key: DASH
owners: [product, design]
---

# Dashboard

The web interface, served at `/app/`, where members create links and look after them. Its users are not engineers and may open it only a few times a month, so it has to be obvious every time. How it looks, and how its details work, are left to the implementer's judgement.

## What it offers

- **DASH-001** The dashboard offers every operation of MNG-010 and nothing else that changes a link.
- **DASH-002** The first screen after signing in is the list of links, arranged as in the wireframe below. The wireframe binds in the four regions it marks A to D, in what each region contains, and in their order from top to bottom. Its proportions, typography, colours and sample wording are placeholders.

  ![Wireframe of the link list screen, with four regions stacked from top to bottom. Region A is a header bar with the product name at the left and the signed-in member's name at the right. Region B is a row with a search field at the left and a "New link" button at the right. Region C is a table of links, one to a row, with columns for the short link, the target, the visits in the last seven days, the state, and a menu of actions. Region D is a footer with controls for moving to newer and older links.](exhibits/link-list.svg)
- **DASH-003** Creating a link asks for the target and nothing else; the slug and the expiry are optional and stay out of the way until wanted. When the link has been created, its short URL is shown, already selected, beside a single control that copies it.
- **DASH-004** A problem with what a member has typed is shown beside the field concerned, in plain words that say what to change, and as early as it can be known: before the form is sent, wherever the rule can be checked in the browser.
- **DASH-005** The state of each link (LINK-002) is shown in words, and never by colour alone.
- **DASH-006** The dashboard can be used at any width from 360 to 1,920 CSS pixels, and with a keyboard alone.
- **DASH-007** The list shows, for each link, its visits over the last seven days, and the page for a single link shows its visits on each of the last 30 days (STAT-001).

## How it should feel

- **DASH-010** A member who has never seen the dashboard SHOULD be able to create a first link and copy its short URL within one minute, without instructions. A product owner judges this by watching three members who have not used Hop before.
- **DASH-011** Every action SHOULD show its result within 100 milliseconds of the member acting, without waiting for the server wherever the outcome is not in doubt.
- **DASH-012** The visual design is the implementer's choice. It SHOULD be quiet and plain: the dashboard is a tool, and nobody should have to learn it twice.
