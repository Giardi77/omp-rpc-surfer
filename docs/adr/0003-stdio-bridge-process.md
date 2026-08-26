# HTTP lives in a stdio Bridge process

Official RPC owns stdin for the life of the process, and an in-process extension cannot take that stream. The CLI therefore ships a Bridge: it binds HTTP, spawns `omp --mode rpc-ui`, and copies JSONL frames. We are not patching omp core and not driving the session through ExtensionAPI. rpc-ui (not plain rpc) so the Surfer can answer extension UI dialogs.
