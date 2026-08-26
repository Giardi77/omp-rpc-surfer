# serve prints Attach URLs and child diagnostics

The serve terminal prints the LAN `ws://` URLs and that it is waiting. The RPC instance’s stderr (and any non-protocol stdout) stays on this terminal so a crashing omp is visible. We do not mirror JSONL frames here.
