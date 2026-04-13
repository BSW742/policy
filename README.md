# AI Policy Advisor

A web application that helps organizations review and improve their AI usage policies. Upload your existing policy and receive expert AI-powered feedback on gaps, risks, and areas for improvement.

**Important**: This tool provides *guidance only* - it critiques and suggests improvements but does not generate policy text. Final policy decisions should involve legal and HR professionals.

## Features

- Upload policy via file or paste text directly
- AI-powered analysis identifying:
  - Strengths in your current policy
  - Gaps and areas of concern
  - Specific recommendations
  - Questions to consider
- Analysis covers scope, data privacy, approval processes, accountability, risk management, and training

## Tech Stack

- **Astro** - Static site generation with hybrid rendering
- **Cloudflare Pages** - Hosting with edge functions
- **Anthropic Claude API** - AI-powered policy analysis

## Setup

### Prerequisites

- Node.js 22+
- Cloudflare account
- Anthropic API key

### Local Development

```bash
# Install dependencies
npm install

# Create .dev.vars with your API key
echo "ANTHROPIC_API_KEY=your-key-here" > .dev.vars

# Start dev server
npm run dev
```

### Deploy to Cloudflare Pages

1. Connect your GitHub repo to Cloudflare Pages
2. Set build command: `npm run build`
3. Set output directory: `dist`
4. Add the API key as a secret:
   ```bash
   npx wrangler pages secret put ANTHROPIC_API_KEY
   ```

## Project Structure

```
├── src/
│   ├── layouts/
│   │   └── Layout.astro       # Base HTML layout
│   ├── pages/
│   │   ├── index.astro        # Main page with upload UI
│   │   └── api/
│   │       └── analyze.ts     # Policy analysis endpoint
├── public/
│   └── favicon.svg
├── astro.config.mjs           # Astro config with Cloudflare adapter
├── wrangler.toml              # Cloudflare Pages config
└── package.json
```

## API Endpoint

`POST /api/analyze`

Request body:
```json
{
  "policy": "Your policy text here..."
}
```

Response:
```json
{
  "analysis": "Markdown-formatted analysis..."
}
```

## License

MIT
