# Attach snapshots, then follows live frames

Because disconnect does not kill the RPC instance, a later Attach must not start from a blank console. The Surfer issues `get_state` and paged `get_messages`, renders that snapshot, then consumes live frames. The Bridge does not keep an event log; the session file on the RPC instance is the source of truth.
