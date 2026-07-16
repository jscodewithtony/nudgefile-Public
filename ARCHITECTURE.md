# Nudgefile Architecture

Nudgefile is built as a hybrid desktop application combining a rich client-side frontend with a secure, local backend daemon, all packaged using Electron.

```mermaid
graph TD
    A[Electron Main Process] -->|Launches| B[Express Local Server]
    A -->|Renders| C[React Frontend UI]
    C -->|Secure Local Requests| B
    B -->|Local AI Calls| D[Ollama Instance]
    B -->|Folder Monitoring| E[Windows Filesystem]
```

## System Components

### 1. Electron Wrapper (`electron/`)
* **Main Process (`main.cjs`):** Responsible for OS-level integration, lifecycle management, window creation, and spawning/managing the local backend server.
* **Preload Script (`preload.js`):** Exposes safe, limited IPC bridges and handles background service initialization coordinates.

### 2. Local Express Backend (`server.ts` & modules)
* **Modular Routers:** Logic is separated into specific services:
  * **Settings Service:** Application settings persistence.
  * **AI Service:** Integrates with local Ollama API for file scanning and pattern extraction.
  * **Workspace Service:** Directly scans designated files and directories, building a local metadata cache.
  * **Monitoring Service:** Uses Node.js native `fs.watch` to detect real-time file creation, deletions, and moves.
  * **Rename Service:** Handles regex, batch renaming, and AI naming execution.
  * **Organizer Service:** Manages custom rule-based workflow pipelines (e.g., auto-move/copy).
  * **History Service:** A local transaction log with full Undo/Redo capability for filesystem alterations.

### 3. Client Frontend (`src/`)
* Built using **React 19**, **TypeScript**, and **Tailwind CSS**.
* Re-scans, rule-matching, and file statuses are synchronized from the backend.

## Security Controls
Because Nudgefile operates with direct filesystem access, security is hardcoded:
* **CORS Limitation:** The Express backend only accepts requests originating from `localhost` / `127.0.0.1` and denies outside connections.
* **Access Control Token:** All API requests require a custom header/query token (`X-Nudgefile-Token`) generated on startup.
