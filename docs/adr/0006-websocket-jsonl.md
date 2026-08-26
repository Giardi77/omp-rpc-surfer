# Frames move on a WebSocket as official JSONL

The Bridge is an HTTP server, but the Attach is one WebSocket that maps to the child's stdin and stdout. Each WS message is one official RPC JSONL frame (text, one JSON object). A second connection is rejected. SSE+POST would split the duplex and fight backpressure; chunked HTTP duplex is worse with intermediaries. Auth, when it exists, is an HTTP/WS handshake concern — not a new frame type.
