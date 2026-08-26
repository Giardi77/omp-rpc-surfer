# omp-rpc-surfer

Standalone Bun CLI for a remote operator: `serve` is the Bridge, `attach` is the Surfer.

On a machine you control, Serve spawns `omp --mode rpc-ui` and exposes official OMP RPC over one WebSocket. On your laptop, Attach a pi-tui that drives that RPC instance. Tools, session file, and files stay on the Serve machine. Theme and keybindings come from laptop `~/.omp`.

## Requirements

- [Bun](https://bun.sh) ≥ 1.3.14
- [`omp`](https://github.com/Giardi77/oh-my-pi) on PATH on the Serve machine

## Install

```bash
git clone https://github.com/Giardi77/omp-rpc-surfer.git
cd omp-rpc-surfer
bun install
```

Run from the clone (`bun src/cli.ts …`) or link the bin:

```bash
bun link
```

## Serve

On the machine whose files and tools you want:

```bash
omp-rpc-surfer serve
```

Prints LAN Attach URLs, for example `ws://192.168.1.20:54321`. Extra `omp` flags go after `--`:

```bash
omp-rpc-surfer serve -- --no-session -n lab
```

v1 binds `0.0.0.0` with **no auth**. Anyone who can reach the port can Attach. One Attach at a time. Dropping the Surfer does not kill the RPC instance; Ctrl-C on Serve does.

## Attach

On your laptop:

```bash
omp-rpc-surfer attach ws://192.168.1.20:54321
```

- Enter sends a text `prompt`
- `/` autocompletes slash commands from the RPC instance
- Escape aborts the current turn

## Language

Naming (Bridge, Surfer, Attach, Serve, RPC instance): [CONTEXT.md](./CONTEXT.md). Design notes: [docs/adr](./docs/adr/).
