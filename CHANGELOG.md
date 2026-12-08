# Changelog

## 0.1.0 (2026-12-08)

- First release: a forwarding client for the hosted com.isitabizday/bizday MCP server (v0.3.23). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `list_calendars`, `list_holidays`, `is_business_day`, `add_business_days`, `count_business_days`, `roll_date`, `frcp_6a_deadline` — the full captured surface, 7 of 7 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `workdaycalc error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
