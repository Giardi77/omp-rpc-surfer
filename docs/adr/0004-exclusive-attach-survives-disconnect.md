# One Attach; disconnect does not kill the RPC instance

Official RPC is one stdin. The Bridge accepts one Surfer at a time and rejects a second Attach. Closing that connection must not close the child's stdin — OMP exits when stdin ends, and a laptop sleep should not kill the remote session. Re-attach is the recovery path.
