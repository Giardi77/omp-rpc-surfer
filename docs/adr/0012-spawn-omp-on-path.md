# serve execs omp on PATH

The Bridge spawns `omp --mode rpc-ui` from PATH and fails clearly if `omp` is missing. We do not pin or bundle a coding-agent version; the remote operator already has omp on that machine. Extra argv after `--` is forwarded unchanged.
