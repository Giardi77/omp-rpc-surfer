# Serve uses cwd, ephemeral port, and omp passthrough

`serve` binds `0.0.0.0` on port 0 (OS-assigned) and prints the Attach URL using real LAN addresses, not `0.0.0.0`. The RPC instance cwd is the process cwd. Flags after `--` go to `omp --mode rpc-ui` unchanged. We are not duplicating omp's flag set and not adding a config file for v1.
