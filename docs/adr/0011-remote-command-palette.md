# Palette is slash autocomplete in the editor

The Surfer prompt box behaves like omp: `/` autocompletes from `get_available_commands` / `available_commands_update`. Choosing an item (or typing it) sends a `prompt` with that text. Non-slash Enter is a user prompt. The abort keybinding sends `abort`. No separate command overlay.
