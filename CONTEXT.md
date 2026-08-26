# RPC Surfer

Language for the omp-rpc-surfer CLI: a Bridge exposes an RPC instance over HTTP so a Surfer can attach and operate it.

## Language

**RPC Surfer** (the CLI):
The standalone `omp-rpc-surfer` binary that Serves a Bridge and Attaches a Surfer console. It is not an OMP plugin or extension.
_Avoid_: omp-rcp-surfer, rcp-surfer, plugin, extension

**RPC instance**:
The OMP process in RPC-UI mode that a Surfer attaches to over HTTP.
_Avoid_: Host, Spot, Publisher, server, rpc host (OMP already uses that for embedding tools/URIs)

**Bridge**:
The process that binds HTTP, spawns the RPC instance, and copies official JSONL frames over a WebSocket.
_Avoid_: proxy, sidecar, gateway, server (alone)

**Surfer**:
The CLI-shipped TUI that attaches over the WebSocket and drives an RPC instance.
_Avoid_: client, viewer, operator (the person), remote, interactive omp

**Attach**:
The exclusive WebSocket a Surfer holds to a Bridge. One Attach at a time; dropping it does not stop the RPC instance.
_Avoid_: session, socket (alone)

**Serve**:
Starting a Bridge so an RPC instance is reachable for Attach.
_Avoid_: publish, host (the verb), listen (alone)

**Remote operator** (the job):
A person running a Surfer on their machine to drive an RPC instance on another machine they also control.
_Avoid_: pair, takeover, agent-as-tool, collab
