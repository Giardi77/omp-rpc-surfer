# The Surfer is a CLI-shipped console, not interactive omp

A remote operator sits in a TUI that talks to the RPC instance. Tools run on the RPC instance machine; the Surfer does not run local tools and does not inject host tools from the laptop. Interactive `omp` owns a local AgentSession this CLI cannot replace, so v1 ships `attach` as its own pi-tui process rather than an ExtensionAPI overlay.
