import type { APIRoute } from 'astro';

export const prerender = false;

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 10;
const RATE_WINDOW = 60 * 60 * 1000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_WINDOW });
    return true;
  }

  if (record.count >= RATE_LIMIT) {
    return false;
  }

  record.count++;
  return true;
}

const EXEC_SYSTEM_PROMPT = `You help small New Zealand healthcare clinics and practices understand if their AI policy is safe and compliant. Write in plain, simple English that a practice manager or GP can understand without IT expertise.

Avoid jargon. Don't mention framework codes like "HMS01" or "CMM2" - just explain what matters in everyday terms.

Your audience: busy people at small clinics (under 25 staff) who want to know "are we okay?" and "what should we fix first?"`;

const EXEC_USER_PROMPT = `Review this AI policy for a small NZ healthcare organisation. Give me a simple, practical report they can act on.

---
POLICY TEXT:
{policy}
---

Write your response in this exact format:

## Quick Summary
One paragraph: Is this policy in good shape, needs work, or needs urgent attention? Be direct.

## What You're Doing Well
3-5 bullet points of strengths (if any). Use plain language.

## Top 3 Things to Fix
The most important gaps, in priority order. For each one:
- **The problem**: What's missing or weak (one sentence)
- **Why it matters**: The real-world risk for your clinic (one sentence)
- **What to do**: A specific, practical action step (one sentence)

## Quick Wins
2-3 easy things they could fix this week with minimal effort.

## Questions to Ask Your Team
3-4 simple questions they should discuss at their next staff meeting.

Keep it under 500 words total. No technical jargon. Write like you're explaining to a smart friend who doesn't work in IT.`;

const SYSTEM_PROMPT = `You are an expert in New Zealand healthcare information security and AI governance. Your role is to assess AI usage policies against two key NZ frameworks:

## 1. HISF - Health Information Security Framework (HISO 10029:2023)
The HISF sets guidelines for securing health information in Aotearoa New Zealand. Key requirements include:

**Security Governance:**
- HMS01: Defined information security roles and responsibilities
- HMS02: Documented and approved health information security policy
- Topic-specific policies for: access control, asset management, backup, cryptography, information management

**Core Security Controls:**
- Access controls with MFA for systems handling PHI
- Asset management and classification (all personal health info is MEDICAL IN CONFIDENCE)
- Backup and recovery procedures with encryption
- Incident management processes
- Integration of security into project management

**Organisation Segments:**
- Hospitals (HISO 10029.1)
- Micro to Small (≤25 staff) (HISO 10029.2)
- Medium to Large (>25 staff) (HISO 10029.3)
- Suppliers (HISO 10029.4)

## 2. CS-CMM2 - Cyber Security Capability Maturity Model Level 2
The NCSC's minimum cyber security standards require CMM2 ("Planned & Tracked") compliance. The 10 Minimum Standards are:

1. **Security Awareness** - Staff training and security culture
2. **Risk Management** - Identifying and managing cyber risks
3. **Assets and their Importance** - Knowing and prioritising assets
4. **Secure Software Configuration** - Hardening systems and applications
5. **Patching** - Timely updates to address vulnerabilities
6. **Multi-factor Authentication** - MFA for critical systems
7. **Detect Unusual Behaviour** - Monitoring and alerting
8. **Least Privilege** - Minimal access rights
9. **Data Recovery** - Backup and restoration capabilities
10. **Response Planning** - Incident response procedures

CMM2 means: "Security capability is well formed. Policies, capabilities, controls and practices are in place and repeatable, designed to meet core security requirements."

## Your Assessment Role

For each policy submitted:
1. Assess alignment with HISF requirements
2. Assess alignment with CS-CMM2 ten minimum standards
3. Identify gaps that could affect compliance
4. Provide specific, actionable recommendations
5. Consider the Health Information Privacy Code 2020 implications

Structure your response as:
- **Compliance Summary**: Overall alignment with HISF and CS-CMM2
- **HISF Assessment**: Coverage of HISF requirements (what's present, what's missing)
- **CS-CMM2 Assessment**: Coverage of each of the 10 minimum standards
- **Critical Gaps**: Priority issues that need immediate attention
- **Recommendations**: Specific guidance for achieving compliance
- **Maturity Assessment**: Estimated CMM level and path to CMM2

Be direct, specific, and reference the actual frameworks. Do NOT write policy text - provide guidance only.`;

const USER_PROMPT = `Please assess the following AI usage policy against NZ healthcare compliance requirements (HISF and CS-CMM2).

This organisation handles patient health information (PHI) and must comply with:
- HISF (HISO 10029:2023) - Health Information Security Framework
- CS-CMM2 - Cyber Security Capability Maturity Model Level 2 minimum standards
- Health Information Privacy Code 2020

---
POLICY TEXT:
{policy}
---

Provide a detailed compliance assessment covering:
1. How well does this policy align with HISF requirements?
2. Does it address all 10 CS-CMM2 minimum standards?
3. What critical gaps exist for healthcare compliance?
4. What specific changes would improve compliance?
5. What is the estimated current maturity level?`;

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const ip = request.headers.get('cf-connecting-ip') ||
               request.headers.get('x-forwarded-for')?.split(',')[0] ||
               'unknown';

    if (!checkRateLimit(ip)) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const body = await request.json();
    const { policy, password, reportType = 'technical' } = body;

    const accessPassword = (locals as any).runtime?.env?.ACCESS_PASSWORD ||
                           import.meta.env.ACCESS_PASSWORD ||
                           process.env.ACCESS_PASSWORD;

    if (!accessPassword) {
      console.error('ACCESS_PASSWORD not configured');
      return new Response(JSON.stringify({ error: 'Service not configured' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (password !== accessPassword) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!policy || typeof policy !== 'string') {
      return new Response(JSON.stringify({ error: 'Policy text is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (policy.length < 50) {
      return new Response(JSON.stringify({ error: 'Policy text is too short' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (policy.length > 100000) {
      return new Response(JSON.stringify({ error: 'Policy text is too long (max 100,000 characters)' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const apiKey = (locals as any).runtime?.env?.ANTHROPIC_API_KEY ||
                   import.meta.env.ANTHROPIC_API_KEY ||
                   process.env.ANTHROPIC_API_KEY;

    if (!apiKey) {
      console.error('ANTHROPIC_API_KEY not configured');
      return new Response(JSON.stringify({ error: 'Service not configured' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const isExec = reportType === 'executive';
    const systemPrompt = isExec ? EXEC_SYSTEM_PROMPT : SYSTEM_PROMPT;
    const userPrompt = isExec ? EXEC_USER_PROMPT : USER_PROMPT;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: isExec ? 1500 : 4096,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: userPrompt.replace('{policy}', policy),
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Anthropic API error:', response.status, errorText);
      return new Response(JSON.stringify({ error: 'Analysis service unavailable' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const data = await response.json();
    const analysis = data.content?.[0]?.text || 'Unable to generate analysis';

    return new Response(JSON.stringify({ analysis }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Analysis error:', error);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
