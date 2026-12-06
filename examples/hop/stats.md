# Analytics

Tells members how much their links are used, and nothing about who used them. The counts answer one question: whether a link is working for the company. Nothing here depends on recognising a visitor from one request to the next.

## Scope

### Covers

- What counts as a visit
- How exact and how fresh the counts are
- How long the counts are kept

### Leaves

- How automated agents are recognised
- How counts are stored

## Counting

Hop keeps one number for each link and each day ([STATS-day]), and nothing else about a visit.

| Term | Meaning | ID |
| --- | --- | --- |
| Day | A UTC calendar day | <a id="STATS-day"></a>STATS-day |

| ID | Requirement |
| --- | --- |
| <a id="STATS-visits-per-day"></a>STATS-visits-per-day | For every link ([HOP-link]), Hop keeps the number of visits ([STATS-visit-definition]) on each day ([STATS-day]) |
| <a id="STATS-visit-definition"></a>STATS-visit-definition | A visit is one `GET` request answered under [REDIRECT-active-302], and no other request is a visit |
| <a id="STATS-count-delay"></a>STATS-count-delay | A visit appears in the counts within 60 seconds |
| <a id="STATS-count-accuracy"></a>STATS-count-accuracy | In normal running, the count for any day is right to within 1% |
| <a id="STATS-crash-loss"></a>STATS-crash-loss | After a crash, at most 60 seconds of visits are lost |
| <a id="STATS-no-bots"></a>STATS-no-bots | Visits made by automated agents that announce themselves as such are left out of the counts |
| <a id="STATS-retention"></a>STATS-retention | The count for a day ([STATS-day]) is kept for 400 days and is then removed |
| <a id="STATS-no-double-count"></a>STATS-no-double-count | A visit is never counted twice |
| <a id="STATS-no-bot-request-data"></a>STATS-no-bot-request-data | Hop keeps nothing about a request that it examined to recognise an automated agent ([HOP-no-visitor-data]) |

Counts that include crawlers say nothing about whether a link is working for the company. This is the reason for [STATS-no-bots].

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="STATS-referrer"></a>STATS-referrer | Is the site that a visit came from recorded, as a host name only? | Nothing about where a visit came from is recorded |

## Reading the counts

| ID | Requirement |
| --- | --- |
| <a id="STATS-reading-counts"></a>STATS-reading-counts | Counts are read through `getLinkStats` in the API ([API-see-link]) and shown in the dashboard ([DASHBOARD-visits-shown]) |
| <a id="STATS-every-day-listed"></a>STATS-every-day-listed | The answer has one entry for each day ([STATS-day]) of the range asked for, including the days with no visits |
| <a id="STATS-default-range"></a>STATS-default-range | Unless both its first and its last day are given, the range is the 30 days that end with the current day |

| ID | Question | Until decided |
| --- | --- | --- |
| <a id="STATS-export-counts"></a>STATS-export-counts | Can members export counts as a file? | No export is built |

## References

- [Product](product.md): [HOP-link], [HOP-no-visitor-data]
- [Redirect](redirect.md): [REDIRECT-active-302]
- [API](manage/api.md): [API-see-link]
- [Dashboard](manage/dashboard.md): [DASHBOARD-visits-shown]

[API-see-link]: manage/api.md#API-see-link
[DASHBOARD-visits-shown]: manage/dashboard.md#DASHBOARD-visits-shown
[HOP-link]: product.md#HOP-link
[HOP-no-visitor-data]: product.md#HOP-no-visitor-data
[REDIRECT-active-302]: redirect.md#REDIRECT-active-302
[STATS-day]: #STATS-day
[STATS-no-bots]: #STATS-no-bots
[STATS-visit-definition]: #STATS-visit-definition
