# 🌿 Twiggy Genie

### Your AI-Powered Food Discovery & Ordering Assistant

Twiggy Genie is an AI-powered food discovery and ordering assistant designed to make finding food easier, more personalized, and more convenient.

Using conversational AI, Twiggy Genie helps users discover restaurants, explore menus, find dishes that match their dietary preferences and budget, manage a cart, and prepare order previews.

---

## ✨ Key Features

- **Conversational food discovery** – Find restaurants and dishes using natural language.
- **Restaurant search** – Explore restaurants based on location, cuisine and preferences.
- **Menu exploration** – Retrieve restaurant menus and dish information.
- **Dietary preferences** – Support for vegetarian and other dietary filters, including Jain-friendly discovery.
- **Budget-aware discovery** – Find dishes within a specified price range.
- **Cart management** – Add dishes, view cart contents and manage quantities.
- **Order preview** – Review order details before proceeding.
- **Order confirmation safeguards** – Order placement is designed to require explicit user confirmation.
- **Order management tools** – Support for order tracking and cancellation workflows.

## 🧠 AI and MCP Integration

Twiggy Genie uses Groq-powered AI with the Model Context Protocol (MCP).

The MCP server exposes commerce tools that allow the AI assistant to interact with restaurant and ordering functionality through structured tool calls.

### Available MCP tools

| Tool | Purpose |
|---|---|
| `search_restaurants` | Search available restaurants |
| `get_menu` | Retrieve restaurant menus |
| `add_to_cart` | Add dishes to the cart |
| `view_cart` | View cart contents |
| `preview_order` | Prepare an order preview |
| `place_order` | Place an approved order |
| `track_order` | Track an order |
| `cancel_order` | Cancel an order |

## 🏗️ Architecture

The project is organized into three main applications:

```text
twiggy-genie/
│
├── apps/
│   ├── web/              # Next.js frontend
│   ├── commerce-api/     # Fastify commerce API
│   └── mcp-server/       # MCP server
│
├── packages/             # Shared packages and contracts
├── evidence/             # Project evidence and screenshots
├── package.json          # Root workspace configuration
├── package-lock.json
└── README.md
```

### Technology Stack

| Technology | Role |
|---|---|
| Next.js | Frontend application |
| React | User interface |
| TypeScript | Application development |
| Fastify | Commerce API |
| PostgreSQL | Database |
| Prisma | Database ORM |
| Groq | AI inference |
| Model Context Protocol | AI-to-tool integration |
| npm Workspaces | Monorepo management |

## 🚀 Getting Started

### Prerequisites

- Node.js
- npm
- PostgreSQL
- Groq API key
- Git

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd twiggy-genie
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create local environment files using the environment examples provided in the respective applications.

Configure the required database connection and Groq API credentials.

**Never commit `.env` files, API keys, passwords or other secrets.**

### 4. Configure the database

Set up PostgreSQL and configure the database connection for Prisma.

Run the database setup and seed commands documented by the project.

### 5. Start the applications

Start the frontend, commerce API and MCP server using the development scripts configured in their respective workspace packages.

Default local service ports:

- Frontend: `3000`
- Commerce API: `4000`
- MCP server: `4001`

## 🔒 Safety and Responsible Ordering

Twiggy Genie is designed with user-controlled ordering and dietary awareness in mind.

Key considerations include:

- Order placement should require explicit user confirmation.
- Cart and order operations should be validated against the user's current state.
- Dietary and allergen information should not be assumed when it is unavailable.
- Unknown allergen information must not be treated as proof that a dish is safe.
- Restaurant availability, menu details and order status should be validated by the relevant backend services.

**Important:** Allergen information and cross-contact risks require verification with the restaurant. The assistant should not guarantee that a dish is allergen-free based only on menu data.

## 📊 Project Data

The development dataset currently includes:

- 120 restaurants
- 3,000 dishes

Dataset values are intended for development and demonstration unless otherwise identified.

## 🧪 Project Status

Twiggy Genie is an active development project.

The frontend, commerce API and MCP server have successfully completed production builds. Basic restaurant and menu discovery has been exercised.

Some areas still require additional verification, including the cart-opening UI, comprehensive allergen handling, automated test coverage and complete end-to-end order workflows.

## 🎯 Vision

The goal of Twiggy Genie is to make food discovery more intelligent and accessible through conversational AI while keeping users in control of their ordering decisions.

## 👨‍💻 Built With

**Twiggy Genie**  
An AI-powered food discovery and ordering assistant.

**Developed for:** India AI Open

