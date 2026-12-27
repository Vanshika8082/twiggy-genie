# Twiggy Genie — System Architecture

## 1. Overview

Twiggy Genie is an AI-powered food discovery and ordering assistant. It helps users discover restaurants and dishes based on location, budget, and dietary preferences. It also supports cart management, order previews, order placement, and order tracking.

The application uses a modular architecture that separates the web interface, AI orchestration, commerce operations, and database.

## 2. Technology Stack

- **Frontend:** Next.js, React, TypeScript
- **AI:** Groq API
- **Tool integration:** Model Context Protocol (MCP)
- **Backend API:** Fastify
- **Database:** PostgreSQL
- **ORM and migrations:** Prisma
- **Validation:** Zod
- **Deployment:** Vercel (frontend), Render (backend services and database)

## 3. High-Level Architecture

```text
                 USER
                   |
                   v
          Next.js Web Application
               (apps/web)
                   |
                   v
          AI Chat API Route
          Groq + MCP Client
                   |
                   v
             MCP Server
           (apps/mcp-server)
                   |
                   v
             Commerce API
          (apps/commerce-api)
                   |
                   v
          PostgreSQL Database
```

## 4. Main Components

### Frontend — apps/web

The Next.js application provides the user interface for:
- AI-powered food discovery and chat
- Restaurant and menu exploration
- Dietary preferences
- Cart management
- Order history and tracking

The frontend communicates with the AI chat route and backend services through configured environment variables.

### AI Orchestration — apps/web

The chat API route uses Groq for language-model responses and the MCP client to connect to the MCP server.

The AI can use available commerce tools to retrieve restaurant information, search menus, manage carts, preview orders, and access order-related operations.

### MCP Server — apps/mcp-server

The MCP server exposes commerce functionality as tools using the Model Context Protocol.

Available tools include:
- `search_restaurants`
- `get_menu`
- `add_to_cart`
- `view_cart`
- `preview_order`
- `place_order`
- `track_order`
- `cancel_order`

It communicates with the Commerce API rather than accessing the database directly.

### Commerce API — apps/commerce-api

The Fastify backend handles core commerce operations, including:
- User authentication and profiles
- Restaurant and dish data
- Cart operations
- Order creation and tracking
- Order confirmation validation

It is responsible for enforcing backend business rules.

### Database

PostgreSQL stores application data. Prisma provides database access, schema management, and migrations.

The database schema includes users, profiles, addresses, carts, cart items, orders, order items, and order confirmations.

## 5. Order Safety and Confirmation

Order placement is designed around explicit user approval.

The application uses an order-preview and confirmation flow. The backend validates confirmation information and checks that it belongs to the relevant user and cart state. Confirmation records are designed to expire and be single-use.

The AI assistant is not intended to place an order without the required user confirmation.

## 6. Dietary Preferences and Guardrails

Dietary preferences are considered during food discovery and recommendations.

The system includes guardrails for dietary requirements and food-related restrictions. However, restaurant-provided allergen information and cross-contact risks may not always be available or independently verified. Unknown allergen information should not be treated as proof that a dish is safe.

## 7. Deployment Architecture

| Component | Hosting |
|---|---|
| Web application | Vercel |
| Commerce API | Render |
| MCP server | Render |
| PostgreSQL database | Render |

Environment variables configure service URLs and credentials. Secrets are kept outside the public source repository.

## 8. Project Structure

```text
twiggy-genie/
├── apps/
│   ├── web/
│   │   └── src/app/
│   ├── commerce-api/
│   │   └── src/
│   └── mcp-server/
│       └── src/
├── packages/
├── package.json
├── package-lock.json
├── .gitignore
├── README.md
└── ARCHITECTURE.md
```

## 9. Design Principles

- Separation of frontend, AI orchestration, and commerce logic.
- MCP-based integration between AI and backend tools.
- Backend enforcement of important business rules.
- Explicit user confirmation for order placement.
- Environment-based configuration and secret management.
- Modular architecture that can be extended with additional tools and services.