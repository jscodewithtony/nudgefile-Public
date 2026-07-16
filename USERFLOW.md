# Nudgefile User Flow

This document details how a user interacts with Nudgefile's core features from start to finish.

```mermaid
sequenceDiagram
    actor User
    participant UI as React UI
    participant BE as Express Backend
    participant AI as Ollama (Local AI)
    participant FS as Filesystem

    User->>UI: Select Folder to Monitor
    UI->>BE: Register Folder path
    BE->>FS: Establish fs.watch monitor
    FS-->>BE: File Added Event
    BE->>AI: Fetch AI Name Suggestion
    AI-->>BE: Suggested Name
    BE-->>UI: Display Suggestion to User
    User->>UI: Click "Apply / Rename"
    UI->>BE: Execute Rename
    BE->>FS: Rename File on disk
    BE->>BE: Log action to History
    User->>UI: Click "Undo"
    UI->>BE: Revert Rename
    BE->>FS: Rename back to original
```

## Core User Workflows

### 1. Initial Setup & AI Connection
1. Launch Nudgefile.
2. The app detects if Ollama is running locally. If not, it prompts the user to start Ollama and download their model of choice (e.g. `llama3`).
3. Once connected, the connection status indicator changes to green.

### 2. Monitoring & Automatic Sorting
1. User navigates to **Monitored Folders** and adds a directory (e.g. `C:\Users\Username\Downloads`).
2. User adds a **Workflow Rule**:
   * *Condition:* If file extension is `.pdf` and name contains "Invoice".
   * *Action:* Move to `C:\Users\Username\Documents\Invoices`.
3. The folder watcher monitors changes in real-time. As soon as a matching file lands, it is moved automatically according to the rules.

### 3. Interactive AI Batch Renaming
1. User opens the **Workspace Dashboard**.
2. Selects files to rename.
3. Clicks **Generate AI Suggestions**.
4. The local AI analyses the current names (and content context if available) to propose clean, descriptive file names.
5. User reviews, edits suggestions, and clicks **Apply Changes**.

### 4. Safety Nets (Undo Actions)
1. If the user makes a mistake renaming or moving files, they navigate to the **Activity History** tab.
2. Select the batch action.
3. Click **Undo** to restore the files back to their original names and locations safely.
