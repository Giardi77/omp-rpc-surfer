# Surfer reuses omp TUI components

The operator should see omp’s assistant/tool transcript, not a purpose-built dump. v1 imports those components from `@oh-my-pi/pi-coding-agent` even though they are not a public UI SDK. Fidelity beats decoupling; breakage on omp upgrades is accepted.
