# Official OMP RPC over HTTP

The CLI exists so a Surfer can drive a remote OMP. Core RPC is already a complete command/event protocol on stdin/stdout. We transport that protocol over HTTP instead of inventing a plugin-owned API or a Telegram-style ExtensionAPI sidecar, so a Surfer is an RPC client and we inherit the existing command set, framing, and docs.
