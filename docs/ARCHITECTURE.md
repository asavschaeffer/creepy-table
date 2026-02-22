# Architecture & Design

Detailed technical documentation for Council Table — covering system architecture, API design, data model, game mechanics, and design patterns.

---

## Table of Contents

- [System Architecture](#system-architecture)
- [API Routes](#api-routes)
- [Real-Time Communication (SSE)](#real-time-communication-sse)
- [AI Provider Routing](#ai-provider-routing)
- [Data Model](#data-model)
- [Game Flow & State Machine](#game-flow--state-machine)
- [Key Design Patterns](#key-design-patterns)
- [OCEAN Personality System](#ocean-personality-system)
- [Memory System](#memory-system)

---

## System Architecture

The application is a Next.js App Router project with a client-side React UI communicating with server-side API routes. Game logic runs entirely on the server, pushing state updates to clients via Server-Sent Events. AI calls go through a multi-provider abstraction layer, and session data is persisted as JSON files on disk backed by an in-memory cache.

```mermaid
graph TB
    subgraph Browser["Browser Client"]
        direction TB
        Landing["Landing Page<br/><code>page.tsx</code>"]
        Session["Session Page<br/><code>session/[id]/page.tsx</code>"]
        
        subgraph UIComponents["UI Components"]
            Table["Table + Avatars"]
            Sidebar["Sidebar<br/>Messages / History / Controls"]
            PlayerInfo["Player Info Sidebar<br/>OCEAN Radar + Timeline"]
        end
        
        Reducer["useReducer<br/>Client State"]
        EventSource["EventSource<br/>SSE Client"]
    end

    subgraph NextServer["Next.js Server"]
        direction TB
        
        subgraph Routes["API Routes"]
            SessionAPI["POST/GET/PUT/DELETE<br/>/api/session"]
            GameAPI["POST /api/game<br/>start | message | vote<br/>pause | resume | speed"]
            StreamAPI["GET /api/stream<br/>SSE Endpoint"]
            GenPlayerAPI["POST /api/generate-player"]
        end

        subgraph GameEngine["Game Engine"]
            Deliberation["Deliberation Loop<br/><code>deliberation.ts</code>"]
            Validation["Invisible Observer<br/><code>validation.ts</code>"]
            Resolution["Resolution Pipeline<br/><code>resolution.ts</code>"]
            Consensus["Consensus Engine<br/><code>consensus.ts</code>"]
            Memory["Memory Manager<br/><code>memory.ts</code>"]
        end

        subgraph StateLayer["State Layer"]
            InMemory["In-Memory Map<br/><code>globalThis.__sessions</code>"]
            SSERegistry["SSE Registry<br/>Pub/Sub Listeners"]
        end
    end

    subgraph AIProviders["AI Providers"]
        AIClient["AI Client Abstraction<br/><code>client.ts</code>"]
        Anthropic["Anthropic API<br/>Claude Sonnet"]
        Google["Google API<br/>Gemini Flash"]
        OpenRouter["OpenRouter API<br/>Any Model"]
    end

    subgraph Disk["File System"]
        JSONFiles["data/sessions/*.json"]
    end

    Session --> Reducer
    Reducer --> UIComponents
    Session -- "fetch()" --> Routes
    EventSource -- "SSE stream" --> StreamAPI
    StreamAPI --> SSERegistry
    
    GameAPI --> Deliberation
    Deliberation --> Validation
    Deliberation --> Resolution
    Resolution --> Consensus
    Deliberation --> Memory
    
    Deliberation --> AIClient
    Validation --> AIClient
    Resolution --> AIClient
    
    AIClient --> Anthropic
    AIClient --> Google
    AIClient --> OpenRouter
    
    GameEngine -- "getSession / setSession" --> InMemory
    GameEngine -- "broadcastSSE" --> SSERegistry
    SSERegistry -- "push events" --> EventSource
    InMemory -- "writeFileSync" --> JSONFiles
    JSONFiles -- "readFileSync (on boot)" --> InMemory
```

---

## API Routes

All routes are under `src/app/api/`. Game actions use a fire-and-forget pattern — the HTTP response returns immediately with `{ ok: true }`, and actual results are pushed to clients via SSE.

```mermaid
graph LR
    subgraph Client
        C[Browser]
    end

    subgraph API["API Routes"]
        subgraph Session["/api/session"]
            S_GET["GET<br/>List all / Get by id"]
            S_POST["POST<br/>Create session"]
            S_PUT["PUT<br/>Update session"]
            S_DELETE["DELETE<br/>Delete session"]
        end
        
        subgraph Game["/api/game"]
            G_START["action: start<br/>Begin game"]
            G_MSG["action: message<br/>Human sends message"]
            G_VOTE["action: vote<br/>Human casts vote"]
            G_PAUSE["action: pause<br/>Pause deliberation"]
            G_RESUME["action: resume<br/>Resume deliberation"]
            G_SPEED["action: speed<br/>Change speed multiplier"]
        end
        
        subgraph Stream["/api/stream"]
            SSE["GET ?sessionId=<br/>SSE connection"]
        end
        
        subgraph GenPlayer["/api/generate-player"]
            GP["POST<br/>AI character sheet"]
        end
    end

    C --> Session
    C --> Game
    C --> Stream
    C --> GenPlayer
```

### Endpoint Reference

#### `GET /api/session`

List all sessions or retrieve one by ID.

| Parameter | Location | Description |
|-----------|----------|-------------|
| `id` | Query string | Optional. If provided, returns a single session. |

**Response:** `Session` object or `Session[]` array.

#### `POST /api/session`

Create a new session.

| Field | Type | Description |
|-------|------|-------------|
| `name` | string | Session name |
| `genre` | string | Genre (fantasy, sci-fi, horror, etc.) |
| `setting` | string | World/setting description |
| `players` | Player[] | Initial player roster |
| `consensusThreshold` | string | `unanimous` \| `majority` \| `two-thirds` |
| `config` | object | `maxDeliberationRounds`, `autoPlay`, `speed` |

**Response:** `{ session: Session }`

#### `PUT /api/session`

Update an existing session (selective merge).

| Field | Type | Description |
|-------|------|-------------|
| `id` | string | Session ID |
| `...fields` | any | Fields to update (merged with existing session) |

#### `DELETE /api/session`

Delete a session by ID.

| Parameter | Location | Description |
|-----------|----------|-------------|
| `id` | Query string | Session ID to delete |

#### `POST /api/game`

Dispatch a game action. Returns `{ ok: true }` immediately; results arrive via SSE.

| Field | Type | Description |
|-------|------|-------------|
| `action` | string | `start` \| `message` \| `vote` \| `pause` \| `resume` \| `speed` |
| `sessionId` | string | Session ID |
| `playerId` | string | Player ID (for `message` and `vote`) |
| `content` | string | Message text (for `message`) |
| `vote` | string | `approve` \| `reject` (for `vote`) |
| `speed` | number | Speed multiplier (for `speed`) |

#### `GET /api/stream`

Server-Sent Events endpoint for real-time updates.

| Parameter | Location | Description |
|-----------|----------|-------------|
| `sessionId` | Query string | Session ID to subscribe to |

**Event types pushed to clients:**

| Event | Description |
|-------|-------------|
| `message` | New message (think, speak, propose, vote, DM narration) |
| `dice_roll` | D20 dice roll result with DC and success/failure |
| `state_update` | Full session state sync |
| `scene_start` | New scene has begun |
| `consensus_reached` | Vote concluded with result |
| `proposal_detected` | A proposal was detected in conversation |
| `ocean_update` | Player OCEAN personality scores changed |
| `game_error` | Error occurred in the game loop |

#### `POST /api/generate-player`

Generate an AI character sheet from a prompt.

| Field | Type | Description |
|-------|------|-------------|
| `genre` | string | Game genre |
| `setting` | string | World setting |
| `existingPlayers` | Player[] | Already-created players (to avoid duplicates) |
| `prompt` | string | Optional guidance for character generation |

**Response:** Generated character object with name, role, backstory, personality, and starting inventory.

---

## Real-Time Communication (SSE)

The application uses Server-Sent Events for real-time updates from the server to all connected clients. This avoids the complexity of WebSockets while providing push-based communication.

```mermaid
sequenceDiagram
    participant Client as Browser Client
    participant Stream as /api/stream
    participant Registry as SSE Registry
    participant Game as Game Engine
    participant AI as AI Provider

    Client->>Stream: GET /api/stream?sessionId=abc
    Stream->>Registry: registerSSEClient(sessionId, writer)
    Stream-->>Client: Connection established

    loop Heartbeat (every 15s)
        Stream-->>Client: : heartbeat
    end

    Client->>Game: POST /api/game {action: "start"}
    Game-->>Client: {ok: true}

    Game->>AI: generateOpeningScene()
    AI-->>Game: Scene description
    Game->>Registry: broadcastSSE("scene_start", scene)
    Registry-->>Client: event: scene_start

    loop Deliberation Rounds
        Game->>AI: shouldPlayerRespond()
        AI-->>Game: true/false

        alt Player responds
            Game->>AI: generatePlayerThought()
            AI-->>Game: Internal thought
            Game->>Registry: broadcastSSE("message", thought)
            Registry-->>Client: event: message (type: think)

            Game->>AI: generatePlayerSpeech()
            AI-->>Game: Public speech
            Game->>Registry: broadcastSSE("message", speech)
            Registry-->>Client: event: message (type: speak)

            Game->>AI: validate() — observer pass
            AI-->>Game: Proposals, OCEAN, therapist notes
            
            opt Proposal detected
                Game->>Registry: broadcastSSE("proposal_detected", proposal)
                Registry-->>Client: event: proposal_detected

                loop Voting
                    Game->>AI: generatePlayerVote()
                    AI-->>Game: approve/reject
                    Game->>Registry: broadcastSSE("message", vote)
                    Registry-->>Client: event: message (type: vote)
                end

                Game->>Registry: broadcastSSE("consensus_reached", result)
                Registry-->>Client: event: consensus_reached
                
                opt Vote passed
                    Game->>AI: determineDC() + narrateOutcome()
                    Game->>Registry: broadcastSSE("dice_roll", roll)
                    Registry-->>Client: event: dice_roll
                end
            end
        end
    end

    Client->>Stream: Connection closed (abort)
    Stream->>Registry: removeSSEClient(sessionId, writer)
```

### SSE Implementation Details

- **Registry:** A `Map<string, Set<WritableStreamDefaultWriter>>` on `globalThis` survives Next.js hot reloads (`src/lib/game/state.ts:86`)
- **Heartbeat:** Every 15 seconds to keep the connection alive (`src/app/api/stream/route.ts:45`)
- **Cleanup:** Listeners are removed on connection abort via `AbortSignal` (`src/app/api/stream/route.ts:54`)
- **Client fallback:** The session page polls `/api/session?id=` every 5 seconds as a safety net alongside SSE (`src/app/session/[id]/page.tsx:262`)

---

## AI Provider Routing

The AI client (`src/lib/ai/client.ts`) abstracts three different API formats behind a unified interface. It routes requests based on the requested model and falls back through a priority chain if a provider is unavailable.

```mermaid
graph TD
    Request["AI Request<br/>(model, prompt, options)"]
    
    Detect{"Detect provider<br/>from model name"}
    
    Request --> Detect
    
    Detect -- "claude-*" --> Anthropic
    Detect -- "gemini-*" --> Google
    Detect -- "other / openrouter/*" --> OpenRouter
    Detect -- "model not recognized" --> Fallback
    
    subgraph Fallback["Fallback Chain"]
        direction TB
        F1{"ANTHROPIC_API_KEY<br/>set?"} -- Yes --> Anthropic
        F1 -- No --> F2{"GOOGLE_API_KEY<br/>set?"}
        F2 -- Yes --> Google
        F2 -- No --> F3{"OPENROUTER_API_KEY<br/>set?"}
        F3 -- Yes --> OpenRouter
        F3 -- No --> Error["Error: No provider available"]
    end
    
    subgraph Anthropic["Anthropic"]
        A_API["api.anthropic.com/v1/messages<br/>x-api-key header<br/>Claude message format"]
    end
    
    subgraph Google["Google"]
        G_API["generativelanguage.googleapis.com<br/>?key= query param<br/>Gemini content format"]
    end
    
    subgraph OpenRouter["OpenRouter"]
        OR_API["openrouter.ai/api/v1/chat/completions<br/>Bearer token<br/>OpenAI chat format"]
    end

    A_API --> Response["Unified Response<br/>(extracted text)"]
    G_API --> Response
    OR_API --> Response
```

### API Functions

| Function | Purpose | Used By |
|----------|---------|---------|
| `generateText(model, system, prompt)` | Plain text generation | Player autonomy checks, simple narration |
| `generateJSON<T>(model, system, prompt)` | Structured JSON output with regex extraction | Validation, state changes, DC determination |
| `generateWithTools(model, system, prompt, tools)` | Tool-use with up to 3 rounds | Player thought/speech (uses `inspect_player` tool) |

### Tool Use

AI players have access to an `inspect_player` tool during thought and speech generation. This tool lets them look up therapist notes (behavioral observations) about other players, giving them social awareness:

```
Tool: inspect_player
Parameters: { playerName: string }
Returns: Therapist notes for the named player, or "No notes yet"
```

The tool-use loop runs up to 3 rounds — the AI can call `inspect_player` for multiple players before producing its final thought/speech output.

---

## Data Model

The central data structure is the `Session` object, which contains all state for a game. Sessions are serialized as JSON and persisted to `data/sessions/{uuid}.json`.

```mermaid
erDiagram
    Session ||--o{ Player : contains
    Session ||--o{ Message : logs
    Session ||--o| Scene : "currentScene"
    Session ||--o{ SceneRecord : "history"
    Session ||--o| Proposal : "currentProposal"
    Session ||--|| Memory : has
    Session ||--|| DeliberationState : has
    Session ||--|| Config : has

    Session {
        string id PK
        string name
        string genre
        string setting
        string consensusThreshold
        object world
    }

    Player {
        string id PK
        string name
        string type "human | ai"
        string model "claude-sonnet-4-6 | gemini-2.5-flash | etc"
        string role
        string backstory
        string personality
        number hp
        number maxHp
        number level
        string[] inventory
        object ocean "O C E A N scores (0-100)"
        string[] therapistNotes
        number actionsObserved
    }

    Message {
        string id PK
        string playerId FK
        string playerName
        string type "think | speak | propose | vote | dm_narration | dm_scene | dice_roll | system | action_result"
        string content
        number timestamp
    }

    Scene {
        string description
        string imageUrl "optional"
    }

    SceneRecord {
        string scene
        string[] proposals
        string[] outcomes
        object[] diceRolls
    }

    Proposal {
        string id PK
        string playerId FK
        string playerName
        string action
        object votes "playerId -> approve|reject|pending"
        string status "voting | approved | rejected"
    }

    Memory {
        string[] short "Current scene transcript"
        string[] long "Compressed past scene summaries"
        object playerNotes "playerId -> therapist notes"
    }

    DeliberationState {
        string phase "idle | scene_presented | deliberating | proposal_active | resolving | narrating"
        number currentRound
        boolean isPaused
    }

    Config {
        number maxDeliberationRounds
        boolean autoPlay
        number speed
    }
```

### OCEAN Scores

Each player has a `Player.ocean` object with five scores:

| Trait | Key | Range | Start |
|-------|-----|-------|-------|
| Openness | `o` | 0-100 | 50 |
| Conscientiousness | `c` | 0-100 | 50 |
| Extraversion | `e` | 0-100 | 50 |
| Agreeableness | `a` | 0-100 | 50 |
| Neuroticism | `n` | 0-100 | 50 |

---

## Game Flow & State Machine

The deliberation phase is the core of the game loop. This diagram shows the full state machine with all transitions and the detailed logic within each phase.

```mermaid
stateDiagram-v2
    [*] --> Idle: Session created

    Idle --> ScenePresented: POST /api/game {action: start}
    
    state ScenePresented {
        [*] --> GenerateScene
        GenerateScene: DM generates scene via AI
        GenerateScene --> BroadcastScene
        BroadcastScene: Broadcast scene_start SSE event
        BroadcastScene --> FlushMemory
        FlushMemory: Compress previous scene to long-term memory
        FlushMemory --> [*]
    }
    
    ScenePresented --> Deliberating: Scene delivered to all clients

    state Deliberating {
        [*] --> ShufflePlayers
        ShufflePlayers: Randomize AI player order (Fisher-Yates)
        ShufflePlayers --> NextPlayer
        
        NextPlayer --> CheckRespond
        CheckRespond: AI decides: shouldPlayerRespond()?
        
        CheckRespond --> ThinkPhase: Yes, will respond
        CheckRespond --> NextPlayer: No, stays silent
        
        ThinkPhase: Generate internal thought (with tool use)
        ThinkPhase --> SpeakPhase
        SpeakPhase: Generate public speech (with tool use)
        SpeakPhase --> ValidatePhase
        
        ValidatePhase: Invisible observer runs
        note right of ValidatePhase
            - Detect proposals
            - Score OCEAN personality
            - Write therapist notes
            - Detect natural consensus
        end note
        
        ValidatePhase --> NextPlayer: No proposal detected
        ValidatePhase --> [*]: Proposal detected
        
        NextPlayer --> RoundEnd: All players processed
        RoundEnd --> ShufflePlayers: Round < max rounds
        RoundEnd --> DMPrompt: 2 consecutive silent rounds
        DMPrompt: DM nudges players for action
        DMPrompt --> ShufflePlayers
    }
    
    Deliberating --> ProposalActive: Proposal detected
    Deliberating --> ScenePresented: Scene ends naturally

    state ProposalActive {
        [*] --> InitiateVoting
        InitiateVoting: Set all votes to pending
        InitiateVoting --> CollectVotes
        CollectVotes: Each AI player votes via AI
        CollectVotes --> HumanVote: Human player's turn
        HumanVote: Wait for human input
        HumanVote --> TallyVotes
        CollectVotes --> TallyVotes: All AI votes in
        TallyVotes: Check consensus threshold
        TallyVotes --> [*]
    }

    ProposalActive --> Resolving: Vote approved
    ProposalActive --> Deliberating: Vote rejected

    state Resolving {
        [*] --> DetermineDC
        DetermineDC: DM sets Difficulty Class (5-25)
        DetermineDC --> RollDice
        RollDice: Roll d20 (flat, no modifiers)
        RollDice --> CompareResult
        CompareResult: Roll >= DC = success
        CompareResult --> [*]
    }

    Resolving --> Narrating: Roll complete

    state Narrating {
        [*] --> NarrateOutcome
        NarrateOutcome: DM narrates success or failure
        NarrateOutcome --> StateChanges
        StateChanges: Determine HP, inventory, world changes
        StateChanges --> ApplyChanges
        ApplyChanges: Apply changes to session
        ApplyChanges --> CheckSceneEnd
        CheckSceneEnd: Should the scene end?
        CheckSceneEnd --> [*]
    }

    Narrating --> ScenePresented: Scene ends, generate next
    Narrating --> Deliberating: Scene continues

    state PausedState {
        [*] --> Waiting
        Waiting: Game loop suspended
        Waiting --> [*]: Resume requested
    }

    Deliberating --> PausedState: POST /api/game {action: pause}
    PausedState --> Deliberating: POST /api/game {action: resume}
```

### Human Player Interaction

When a human player sends a message (via `POST /api/game {action: "message"}`):

1. The message is added to the session log
2. It goes through the same validation pass (proposal detection, OCEAN scoring)
3. All AI players get a chance to react in shuffled order
4. Each AI player decides whether to respond to the human's message
5. The deliberation loop continues

Human voting works the same way — the loop pauses until the human submits their vote.

---

## Key Design Patterns

### Fire-and-Forget Async

Game actions (`start`, `message`, `vote`) return `{ ok: true }` immediately via HTTP. The actual game logic runs asynchronously on the server, with results pushed to clients through SSE. This avoids HTTP request timeouts for long-running AI operations.

```
Client: POST /api/game {action: "start"} → 200 {ok: true}   (instant)
Server: startGame() → generateOpeningScene() → ...           (runs async)
Server: broadcastSSE("scene_start", scene) → Client          (pushed later)
```

### Invisible Observer

The validation layer (`src/lib/game/validation.ts`) is a meta-AI that reads all conversation and makes structural decisions without being visible to the in-fiction characters:

- **Proposal detection** — Identifies when a player proposes a concrete action
- **Consensus detection** — Detects natural agreement in conversation
- **OCEAN scoring** — Adjusts Big Five personality scores based on observed behavior
- **Therapist notes** — Builds a running psychological profile per player

All validation uses low temperature (0.3) for analytical precision.

### Reactive Conversation Model

Rather than strict turn-based play, AI players **decide whether to speak** each round via `shouldPlayerRespond()`. This creates natural conversation dynamics:

- Players stay silent if they agree or have nothing to add
- Players always respond to new scenes
- Players speak up when addressed, when they disagree, or when they have a new idea
- The decision is cheap (~30 tokens) to avoid wasting API calls

### Hybrid State Persistence

Session state lives in two places:

1. **In-memory Map** — Fast reads/writes during gameplay, pinned to `globalThis` to survive Next.js hot reloads
2. **File system** — JSON files in `data/sessions/` written on every state change, read on server boot

This gives the speed of in-memory access with durability of disk persistence, without requiring a database.

### Social Intelligence via Tool Use

AI players can use the `inspect_player` tool during thought and speech generation to look up behavioral notes about other players. This creates social dynamics where AI players form opinions about each other based on observed behavior, not just what was said.

---

## OCEAN Personality System

Council Table tracks each player's Big Five personality traits using the OCEAN model. Scores are not pre-set — they emerge from observed behavior during gameplay.

### How It Works

1. After every player action, the invisible observer AI scores the behavior on each OCEAN dimension
2. Adjustments range from -5 to +5 per action
3. Adjustments are **weighted less over time** as scores stabilize:
   - Weight = `max(0.3, 1 - actionsObserved / 100)`
   - Early actions have full impact; later actions have diminishing effect
4. Scores are clamped to 0-100
5. Players never see their own OCEAN scores in-fiction — they're visible only in the Player Info sidebar

### The Five Traits

| Trait | High Score | Low Score |
|-------|-----------|-----------|
| **Openness** | Creative, curious, open to new experiences | Practical, conventional, prefers routine |
| **Conscientiousness** | Organized, careful, disciplined | Flexible, spontaneous, careless |
| **Extraversion** | Outgoing, assertive, talkative | Reserved, quiet, reflective |
| **Agreeableness** | Cooperative, trusting, helpful | Competitive, skeptical, challenging |
| **Neuroticism** | Emotionally reactive, anxious, volatile | Calm, stable, resilient |

### Visualization

The Player Info sidebar renders OCEAN scores as an **SVG radar chart** (pentagon shape) with animated transitions when scores change. Each vertex represents one trait, with the filled area showing the player's personality profile.

---

## Memory System

The memory system (`src/lib/game/memory.ts`) maintains context across scenes without overwhelming AI context windows.

### Two-Tier Architecture

```
┌─────────────────────────────────────────────────┐
│ Short-Term Memory                               │
│ Full transcript of the current scene            │
│ Cleared at scene boundaries                     │
├─────────────────────────────────────────────────┤
│ Long-Term Memory                                │
│ AI-compressed summaries of past scenes          │
│ Grows over time, one entry per completed scene  │
├─────────────────────────────────────────────────┤
│ Player Notes                                    │
│ Per-player therapist assessments                │
│ Persist across scenes, updated continuously     │
└─────────────────────────────────────────────────┘
```

### Scene Boundary Flow

When a scene ends:

1. `flushToLongTerm()` is called
2. The DM AI compresses the full scene transcript into a concise summary (`compressScene()`)
3. The summary is appended to `memory.long`
4. `memory.short` is cleared for the next scene
5. `memory.playerNotes` persist untouched

### Context Construction

When generating AI responses, the system builds context from:

- **System prompt** — Role, personality, game rules
- **Long-term memory** — Compressed history of all past scenes
- **Short-term memory** — Full transcript of the current scene
- **Player notes** — Behavioral observations (available via `inspect_player` tool)
- **Current state** — HP, inventory, world state, active proposal

This gives AI players a sense of history and continuity without exceeding context limits.
