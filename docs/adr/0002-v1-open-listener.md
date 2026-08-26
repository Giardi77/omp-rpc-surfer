# v1 listens on all interfaces with no auth

Day-one goal is a working remote-operator path, not a multi-user service. v1 binds `0.0.0.0` and accepts any client that can reach the port. Auth is deferred on purpose; adding it later must not change the RPC frames, only the HTTP envelope.
