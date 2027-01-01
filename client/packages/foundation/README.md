# Foundation

`@taskmigo/foundation` provides reusable primitives independent of application and transport code.

## Time zones and Luxon precision

`@taskmigo/foundation/time-zone` uses the account's server-provided rules, including transitions and historical offsets in seconds. `serverTimeZone` adapts those rules to a Luxon `Zone`; the Web application sets it as Luxon's browser default after loading account settings. Forms follow changes to those settings. The server's rules remain authoritative; do not substitute the browser's IANA database for them.

Luxon 3.7.2 represents offsets in minutes as floating-point numbers. For some historical offsets containing seconds, converting the fractional-minute offset back to milliseconds can change a local date-time field by one millisecond. The issue is not limited to formatting: reading fields and subsequent calendar arithmetic can also be affected. For example, a fixed offset of −3,996 seconds at Unix epoch can yield local milliseconds `001` instead of `000`. An instant passed to `DateTime.fromMillis` retains its original timestamp until an operation derives a new one, but a derived timestamp may differ.

This limitation is accepted for Luxon operations with the browser default zone, including `FixedOffsetZone` with fractional-minute offsets and `localTime` when converting an instant for display. Do not assume these operations preserve exact milliseconds for historical second offsets. Use the server-based local-entry resolution for skipped or repeated times rather than relying on Luxon's automatic zone resolution. Neither changing a time zone nor displaying an existing value rewrites the stored instant.
