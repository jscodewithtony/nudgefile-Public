<div align="center">
  <img src="https://via.placeholder.com/150x150.png?text=Nudgefile+Logo" alt="Nudgefile Logo" width="120" />
  <h1>Nudgefile</h1>
  <p><strong>AI-powered intelligent file organization for Windows.</strong></p>

  <p>
    <a href="https://github.com/jscodewithtony/Renamer-main/actions"><img src="https://img.shields.io/github/actions/workflow/status/jscodewithtony/Renamer-main/release.yml?style=flat-square" alt="Build Status"></a>
    <a href="https://github.com/jscodewithtony/Renamer-main/releases"><img src="https://img.shields.io/github/v/release/jscodewithtony/Renamer-main?style=flat-square" alt="Release"></a>
    <a href="https://github.com/jscodewithtony/Renamer-main/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square" alt="License"></a>
    <a href="https://ollama.com/"><img src="https://img.shields.io/badge/AI-Ollama-black?style=flat-square&logo=ollama" alt="Local AI"></a>
  </p>
</div>

<br />

Nudgefile is a modern, privacy-first desktop application designed to streamline how you manage your Windows filesystem. By combining powerful automation pipelines with local, on-device AI through Ollama, Nudgefile helps you intelligently organize workspaces, batch rename files with context, detect duplicates, and monitor directories in real-time—all without your data ever leaving your machine.

---

## ✨ Features

- 🧠 **AI File Renaming:** Automatically generate clean, standardized file names based on context and file history.
- 🔒 **Local AI via Ollama:** 100% private, on-device AI integration. No cloud processing, no subscriptions.
- ⚡ **Workflow Automation:** Build custom rule-based pipelines to automatically move, copy, and organize files as they hit your system.
- 🔍 **Smart Duplicate Detection:** Identify and manage exact and similar duplicate files based on content hashes and visual similarity.
- 📂 **Real-Time Folder Monitoring:** Watch specific directories and instantly execute automation rules on incoming files.
- ⏪ **Undo System:** Safely revert any renaming, copying, or moving action with a fully tracked activity history.
- 🪟 **Windows Native Experience:** Built from the ground up for Windows, feeling right at home on modern OS versions.
- 🛡️ **Privacy-First Architecture:** Your files, images, and data never leave your local environment.

---

## 📸 Screenshots

> *Screenshots coming soon...*

|<img src="https://via.placeholder.com/600x400.png?text=Dashboard" width="400"> | <img src="https://via.placeholder.com/600x400.png?text=Workflow+Builder" width="400"> |
|:---:|:---:|
| *Main Dashboard & Analytics* | *Custom Workflow Automation* |

---

## 🛠️ Tech Stack

Nudgefile is built with a modern, high-performance web stack tailored for the desktop:

- **Core:** [Electron](https://www.electronjs.org/), [Node.js](https://nodejs.org/)
- **Frontend:** [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS v4](https://tailwindcss.com/)
- **Build & Packaging:** [Vite](https://vitejs.dev/), [Electron Builder](https://www.electron.build/)
- **Updates:** [Electron Updater](https://www.electron.build/auto-update)
- **Local AI Engine:** [Ollama](https://ollama.com/)

---

## 🚀 Installation

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn
- Git

### Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/jscodewithtony/Renamer-main.git
   cd Renamer-main
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run electron:start
   ```
   *This command spins up the Vite dev server and launches the Electron application.*

---

## 🤖 Local AI Setup

Nudgefile leverages **Ollama** to provide entirely offline AI capabilities. 

1. **Install Ollama:** Download and install Ollama from [ollama.com](https://ollama.com/download).
2. **Download Models:** Open your terminal and pull a lightweight model (e.g., `llama3` or `mistral`):
   ```bash
   ollama run llama3
   ```
3. **Connect Nudgefile:** Nudgefile will automatically detect your local Ollama instance running on the default port (`http://localhost:11434`). 

---

## 🔐 Environment Variables

For local development and testing, create a `.env` file in the root directory.

```bash
cp .env.example .env
```

**`.env.example` Structure:**
```env
# General configuration
NODE_ENV=development

# Optional: If testing payment/donation UI components locally
VITE_RAZORPAY_KEY_ID=your_test_key_here
```
*Note: Because Nudgefile relies strictly on local AI, no API keys for OpenAI, Anthropic, or cloud providers are required for core functionality.*

---

## 📁 Project Structure

```text
Renamer-main/
├── .github/
│   └── workflows/          # CI/CD pipelines and release automation
├── electron/
│   ├── main.cjs            # Electron main process entry
│   └── preload.js          # Secure IPC bindings
├── locales/                # i18n translation files
├── src/
│   ├── components/         # React UI components (Sidebar, Modals, Views)
│   ├── context/            # React context providers (WorkspaceContext)
│   ├── App.tsx             # Main React application shell
│   └── index.css           # Tailwind configuration and global styles
├── server.ts               # Local Node.js backend (Filesystem & SQLite)
├── package.json
└── vite.config.ts          # Vite build configuration
```

---

## 🔄 Development Workflow

Nudgefile follows a standard `git-flow` methodology to ensure stable releases.

- **`main`**: The stable, production-ready branch. Code here is always deployable.
- **`dev`**: The active integration and development branch. All feature branches merge here first.
- **`feature/*`**: Isolated branches for active development (e.g., `feature/smart-organiser`).

**To contribute:**
1. Checkout the `dev` branch.
2. Create a new `feature/your-feature-name` branch.
3. Submit a Pull Request targeting `dev`.

---

## 📦 Auto Updates

Nudgefile utilizes `electron-updater` tied to GitHub Releases for a seamless update experience.

- When a new tag (e.g., `v1.0.1`) is pushed to `main`, the **GitHub Actions** pipeline automatically triggers.
- The pipeline builds the Windows `.exe` installers.
- Assets are published to the GitHub Releases page.
- Existing installations automatically detect the new release, download the patch in the background, and prompt the user to restart.

---

## 🏗️ Building for Production

To compile Nudgefile into a distributable Windows executable:

```bash
npm run electron:build
```
The compiled output, including the `.exe` installer and unpacked application, will be generated in the `dist-electron-build/` directory.

---

## 🛡️ Security & Privacy

We believe your filesystem is strictly your business.
- **Local-First AI:** Prompts, file names, and organizational structures are processed entirely on your machine via Ollama. 
- **Isolated Execution:** Electron's context isolation is enabled by default to prevent unauthorized IPC calls.
- **Safe Filesystem Handling:** The application includes guardrails to prevent accidental modification of critical Windows system directories (`C:\Windows`, `C:\Program Files`, etc.).

---

## 🗺️ Roadmap

- [ ] **macOS & Linux Support:** Expand cross-platform compatibility.
- [ ] **Advanced AI Workflows:** Chain multiple local AI prompts together for complex file sorting.
- [ ] **Smarter Automation:** Support for EXIF data parsing and regex-based visual grouping.
- [ ] **Plugin Ecosystem:** Allow developers to write custom Node.js execution blocks.
- [ ] **Encrypted Cloud Sync:** Optional end-to-end encrypted syncing of workflow rules across devices.

---

## 🤝 Contribution Guide

We welcome contributions from the community! 
1. Fork the repository.
2. Follow the development workflow outlined above.
3. Ensure your code passes all linting (`npm run lint`).
4. Submit a clear, descriptive Pull Request.

---

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

<br />
<div align="center">
  <sub>Built with ❤️ for privacy and productivity.</sub>
</div>