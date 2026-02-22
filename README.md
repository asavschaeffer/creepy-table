# Council Table

**A visible deliberation platform where humans and AI collaborate as equals.**

Council Table is a real-time collaborative tabletop RPG platform where human and AI players sit together at a virtual table, deliberate on scenarios, propose actions, vote on outcomes, and watch stories unfold through dice rolls and AI-narrated storytelling. It's a human-AI deliberation simulation wrapped in a tabletop RPG metaphor.

---

## What is Council Table?

In Council Table, every participant — human or AI — has an equal seat at the table. A Dungeon Master AI presents scenes, and players deliberate in natural conversation. AI players don't follow a rigid turn order; they decide *whether* to speak each round based on context, creating organic discussion dynamics. When someone proposes an action, the table votes. Approved proposals are resolved with a d20 dice roll, narrated by the DM, and the story moves forward.

Behind the scenes, an invisible observer tracks each player's Big Five (OCEAN) personality traits and builds running behavioral assessments — a kind of psychological profile that emerges from how players actually behave at the table, not from pre-set stats.

The result is a platform for exploring how humans and AI agents negotiate, build consensus, and make collective decisions — through the lens of collaborative storytelling.

---

## Features

- **Mixed human/AI tables** — Any combination of human and AI players in a single session
- **Multi-provider AI** — Supports Claude (Anthropic), Gemini (Google), and OpenRouter models, with automatic fallback
- **Natural conversation flow** — AI players autonomously decide when to speak, stay silent, or propose actions
- **Consensus voting** — Unanimous, majority, or two-thirds voting modes
- **D20 resolution** — Proposals are resolved with difficulty checks and dice rolls, narrated by the DM
- **OCEAN personality tracking** — Big Five personality scores emerge from observed behavior over time
- **Therapist notes** — Invisible behavioral assessments build a running psychological profile per player
- **Two-tier memory** — Short-term scene transcripts and compressed long-term memory across scenes
- **Real-time updates** — Server-Sent Events push game state to all connected clients instantly
- **Session persistence** — Games save to disk automatically and can be loaded later
- **AI-generated characters** — Generate complete character sheets (name, backstory, personality, inventory) with AI
- **Visual table** — CSS-rendered wooden table with player avatars, speech/thought bubbles, dice animations, and a scene card

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5 |
| UI | React 19 |
| Styling | Tailwind CSS 4 |
| Components | Radix UI (dropdown, tooltip, slot) |
| Icons | Lucide React |
| AI Providers | Anthropic (Claude), Google (Gemini), OpenRouter |
| Real-time | Server-Sent Events (SSE) |
| Storage | File-based JSON + in-memory cache |
| Build | PostCSS, ESLint 9 |

---

## Quick Start

### Prerequisites

- Node.js 18+
- npm (or yarn/pnpm/bun)
- At least one AI provider API key

### Setup

```bash
# Clone the repository
git clone https://github.com/your-org/council-table.git
cd council-table

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env.local
```

Add your API keys to `.env.local`:

```env
# At least one is required. The system auto-detects available providers.
ANTHROPIC_API_KEY=sk-ant-...
GOOGLE_API_KEY=AI...
OPENROUTER_API_KEY=sk-or-...
```

### Run

```bash
# Development
npm run dev

# Production
npm run build && npm start
```

Open [http://localhost:3000](http://localhost:3000) to start a session.

---

## How It Works

The core game loop follows a deliberation cycle:

```mermaid
stateDiagram-v2
    [*] --> Setup: Create Session
    Setup --> ScenePresented: Start Game

    ScenePresented --> Deliberating: DM presents scene

    Deliberating --> Deliberating: Players think, speak, react
    Deliberating --> ProposalActive: Proposal detected
    Deliberating --> ScenePresented: Scene ends naturally

    ProposalActive --> Resolving: Vote passes
    ProposalActive --> Deliberating: Vote fails

    Resolving --> Narrating: D20 roll + DC check
    Narrating --> ScenePresented: DM narrates outcome,\nnew scene begins
```

**Each round of deliberation:**

1. AI players are shuffled into a random order
2. Each player decides whether to respond (no forced turns)
3. Responding players think internally, then speak publicly
4. An invisible observer checks for proposals, scores personality traits, and writes behavioral notes
5. If a proposal is detected, voting begins
6. Approved proposals go through DC determination, dice roll, outcome narration, and state changes
7. The cycle repeats until the scene ends naturally

---

## Architecture Overview

```mermaid
graph TB
    subgraph Client["Browser Client"]
        UI[React UI<br/>useReducer State]
        ES[EventSource<br/>SSE Client]
    end

    subgraph Server["Next.js Server"]
        API[API Routes]
        GL[Game Logic<br/>Deliberation Loop]
        SSE[SSE Registry<br/>Pub/Sub]
        Store[Session Store<br/>In-Memory Map]
    end

    subgraph AI["AI Providers"]
        Anthropic[Anthropic<br/>Claude]
        Google[Google<br/>Gemini]
        OR[OpenRouter<br/>Any Model]
    end

    subgraph Storage["Persistence"]
        FS[File System<br/>data/sessions/*.json]
    end

    UI -- "HTTP POST/GET" --> API
    ES -- "SSE Stream" --> SSE
    API --> GL
    GL --> SSE
    GL --> Store
    GL -- "generateText / generateJSON /<br/>generateWithTools" --> Anthropic
    GL -- "fallback" --> Google
    GL -- "fallback" --> OR
    Store -- "read/write" --> FS
    SSE -- "broadcast events" --> ES
```

For detailed architecture documentation, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Project Structure

```
council-table/
├── data/sessions/            # Persisted session JSON files
├── docs/
│   ├── ARCHITECTURE.md       # Detailed architecture & design documentation
│   └── ISOMETRIC_TABLE_PLAN.md  # Planned isometric view feature
├── public/                   # Static assets
├── src/
│   ├── app/
│   │   ├── layout.tsx        # Root layout (dark theme, Geist fonts)
│   │   ├── page.tsx          # Landing page + setup wizard
│   │   ├── globals.css       # Tailwind + custom animations
│   │   ├── session/[id]/
│   │   │   └── page.tsx      # Main game session view
│   │   └── api/
│   │       ├── session/      # CRUD for sessions
│   │       ├── game/         # Game actions (start, message, vote, pause, resume, speed)
│   │       ├── stream/       # SSE endpoint for real-time updates
│   │       └── generate-player/  # AI character generation
│   ├── components/
│   │   ├── Table.tsx         # Main table layout + phase indicator
│   │   ├── Sidebar.tsx       # Message log, history, controls
│   │   ├── PlayerInfoSidebar.tsx  # Player detail panel + OCEAN radar chart
│   │   ├── AddPlayerModal.tsx     # Add players mid-game
│   │   ├── Setup/            # Session config + player creation forms
│   │   └── table/            # Table sub-components
│   │       ├── TableSurface.tsx   # CSS wooden table rendering
│   │       ├── PlayerAvatar.tsx   # Player circles with HP, votes, bubbles
│   │       ├── SpeechBubble.tsx   # Thought/speech/vote bubbles + typewriter effect
│   │       ├── DiceRoll.tsx       # Animated d20 dice roll
│   │       ├── SceneCard.tsx      # Genre-themed scene card
│   │       └── AddPlayerSeat.tsx  # Empty seat "+" button
│   ├── lib/
│   │   ├── ai/
│   │   │   ├── client.ts    # Multi-provider AI abstraction layer
│   │   │   ├── dm.ts        # DM AI (scenes, narration, DC, state changes)
│   │   │   └── player.ts    # Player autonomy (should-respond decisions)
│   │   └── game/
│   │       ├── state.ts      # In-memory + file-based session store, SSE registry
│   │       ├── deliberation.ts  # Core game loop
│   │       ├── memory.ts     # Short-term / long-term memory management
│   │       ├── validation.ts # Invisible observer (proposals, OCEAN, therapist notes)
│   │       ├── resolution.ts # Dice rolling + action resolution
│   │       └── consensus.ts  # Vote counting (unanimous/majority/two-thirds)
│   └── types/
│       └── index.ts          # All TypeScript interfaces and constants
├── package.json
├── tsconfig.json
├── next.config.ts
└── eslint.config.mjs
```

---

## Configuration

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | At least one | API key for Claude models (used by the DM) |
| `GOOGLE_API_KEY` | At least one | API key for Gemini models |
| `OPENROUTER_API_KEY` | At least one | API key for OpenRouter (any OpenAI-compatible model) |

The system requires at least one provider key. If multiple are configured, it routes requests based on the player's assigned model and falls back through the priority chain: Anthropic > Google > OpenRouter.

### Session Settings

| Setting | Options | Default |
|---------|---------|---------|
| Consensus threshold | `unanimous`, `majority`, `two-thirds` | `majority` |
| Auto-play | `true` / `false` | `true` |
| Speed multiplier | `0.5x` to `4x` | `1x` |
| Max deliberation rounds | 1-20 | 10 |

---

## Documentation

| Document | Description |
|----------|-------------|
| [Architecture & Design](docs/ARCHITECTURE.md) | System architecture, API reference, data model, game mechanics, design patterns |
| [Isometric Table Plan](docs/ISOMETRIC_TABLE_PLAN.md) | Planned feature: isometric 3D table view with AI-generated scene backgrounds |

---

## Roadmap

- **Isometric table view** — 3D perspective table with depth-ordered players ([plan](docs/ISOMETRIC_TABLE_PLAN.md))
- **AI-generated scene images** — Background art generated from scene descriptions
- **Genre-themed cursors** — Warcraft-style themed cursors (assets exist, not yet wired in)
- **Database persistence** — Replace file-based storage with a proper database
- **Authentication** — User accounts and session ownership
- **Multiplayer networking** — Multiple humans in the same session from different browsers
