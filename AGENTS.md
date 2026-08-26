# omp-rpc-surfer

Standalone Bun CLI for a remote operator: `serve` is the Bridge, `attach` is the Surfer.

## Language

Naming Bridge, Surfer, Attach, Serve, RPC instance: [`CONTEXT.md`](./CONTEXT.md).

## Decisions

Transport, Attach cardinality, spawn, Surfer console, or auth envelope: [`docs/adr/`](./docs/adr/).

## Official RPC

Frames on the wire are omp’s RPC JSONL. Protocol: oh-my-pi `docs/rpc.md` and `@oh-my-pi/pi-coding-agent` types. Each WebSocket message is one JSON object, text. Auth, when it exists, is the HTTP/WS handshake; the frames stay the same.

OMP exits when RPC stdin closes. The Bridge holds that stdin for the child’s life. A dropped Attach is re-Attach.

## Serve

`omp-rpc-surfer serve` binds `0.0.0.0` on port 0, no auth. Spawns `omp --mode rpc-ui` from PATH in process cwd; argv after `--` is passthrough. Missing `omp` fails clearly.

One Attach. A second WebSocket is rejected.

Print LAN `ws://` URLs (real addresses) and that it is waiting. Child stderr (and non-protocol stdout) stays on this terminal. Ctrl-C kills the child.

## Attach

`omp-rpc-surfer attach <url>` is the CLI-shipped pi-tui. Chrome from the laptop `~/.omp`. Transcript from omp’s TUI components (`@oh-my-pi/pi-coding-agent`). Snapshot `get_state` + paged `get_messages`, then live frames — a torn mid-turn is fine. The session file on the RPC instance is the source of truth.

Editor: `/` autocompletes from `get_available_commands` / `available_commands_update` and sends a `prompt`; non-slash Enter is a prompt; abort sends `abort`. Prompts are text. Answer `extension_ui_request`. Tools run on the RPC instance; the Surfer is the RPC client.

## Runtime

Bun. `Bun.serve` for the HTTP/WS Bridge. Spawn with Bun APIs.
