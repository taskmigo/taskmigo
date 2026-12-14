# Illustrative example: execution boundary

This excerpt illustrates the intended writing style using the Kernel architecture article. It is not a source-verified replacement for that article. Verify implementation and tests at the target revision before publishing real architecture documentation.

## Weak presentation

> The SDK manages connections and performs calls. The Worker runs operations using the Kernel and its modules. The dispatcher handles requests, cancellation and responses. Workers are asynchronous and provide improved performance. Disconnect closes the connection and cancels requests. Reconnecting creates a new connection.

This mixes layers, implies an unsupported performance benefit and leaves readers uncertain whether disconnect terminates the Worker or rolls back an issued write.

## Better presentation

The web host owns a document-scoped Worker. Each authenticated connection owns a separate SDK and dispatcher. Features call the public SDK; the Worker executes operations through Kernel modules. The backend remains authoritative for authorization and mutation outcomes.

```mermaid
flowchart TB
    subgraph Browser["Browser document"]
        subgraph Main["Main thread"]
            Feature["Feature"] --> SDK["SDK"]
        end
        subgraph Worker["Dedicated Worker"]
            Dispatcher["Kernel dispatcher"] --> Module["Domain module"] --> HTTP["HTTP client"]
        end
        SDK <-->|MessageChannel| Dispatcher
    end
    subgraph Server["Server"]
        BFF["Same-origin BFF"] --> Backend["Backend"]
    end
    HTTP -->|HTTP| BFF
```

| Owner            | Lifetime         | Responsibility                                      |
| ---------------- | ---------------- | --------------------------------------------------- |
| Web host         | Document         | Own the Worker and replace failed instances         |
| SDK / dispatcher | Connection       | Correlate requests and isolate replies              |
| Active handler   | Until settlement | Execute operations and retain capacity while active |

Disconnect closes the connection, not the Worker. Cancellation can abort an issued GET but does not abort an already-dispatched mutation merely because the SDK disconnected. Reconnect creates a fresh connection whose responses cannot satisfy old requests. Document reload can interrupt in-flight work; resolve uncertain mutation outcomes before retrying.

This separates connection lifetime from execution lifetime. It does not establish a security sandbox or demonstrate a performance improvement.

## Why this is better

The diagram establishes the boundary, the table adds ownership and lifetimes, and prose explains failure consequences without repeating every arrow. The same explanation remains relevant if another feature adopts the SDK. Feature-specific workflows and business rules do not belong here. Exact types and limits belong in source. Real architecture documentation must preserve other material invariants and link the implementation and test owners.
