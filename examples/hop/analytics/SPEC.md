---
key: STAT
owners: [product, privacy]
uses: [RDR, API, DASH]
---

# Analytics

Tells members how much their links are used, and nothing about who used them. The counts exist to answer one question — is this link working for us? — and anything that would need a visitor to be recognised from one request to the next is out of scope for good.

## Counting

- **STAT-001** For every link, Hop keeps the number of visits on each day, where a day is a UTC calendar day.
- **STAT-002** A *visit* is one `GET` request answered under RDR-001.1. A `HEAD` request, or a request answered in any other way, is not a visit.
- **STAT-003** A visit appears in the counts within 60 seconds.
- **STAT-004** In normal running, the count for any day is right to within 1%. After a crash, up to 60 seconds of visits MAY be lost. No visit is ever counted twice.
- **STAT-005** Hop SHOULD leave out of the counts the visits made by automated agents that announce themselves as such. How they are recognised is the implementer's choice, within HOP-010: a request can be examined as it passes, but nothing about it is kept.
- **STAT-006** Daily counts are kept for 400 days and are then removed.

## Reading the counts

- **STAT-010** Counts are read through the `getLinkStats` operation of the API (API-001) and are shown in the dashboard (DASH-007). The answer has one entry for each day of the range asked for, including the days with no visits. Unless both its first and its last day are given, the range is the 30 days that end with the current day.

## Not decided

- **STAT-020** TBD: whether to record the site a visit came from, as a host name only. Until this is decided, nothing about where a visit came from is recorded.
- **STAT-021** TBD: whether members can export counts as a file.
