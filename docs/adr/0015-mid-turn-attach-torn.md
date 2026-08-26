# Mid-turn Attach snapshots then follows live

Attach can happen while the RPC instance is streaming. The Surfer still does `get_state` + paged `get_messages`, then live frames. The current turn may be torn (early tokens already gone). The Bridge does not buffer a replay log. Waiting or rejecting would punish the disconnect we already promised to survive.
