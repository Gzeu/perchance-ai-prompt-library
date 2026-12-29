# Note de release — Gzeu/perchance-ai-prompt-library

Bump sugerat din mesajele de commit: **minor** (major = schimbări incompatibile, minor = funcționalități noi, patch = corecții).
Tag sugerat: verifică local cu `git tag --sort=-v:refname | head -5` și alege următoarea versiune; dacă e primul release, începe cu v1.0.0.

## ✨ Funcționalități noi
- rewrite MCP template-tool to use TemplateLibrary word banks
- expand template library, fix output template bugs, add listTemplates/getTemplate
- add web UI for scraping perchance.org generators
- integrate jsdom for lightweight perchance.org generator scraping
- complete v8.0.0 transformation - CLI + MCP toolkit
- add tsconfig.json, .gitignore, CHANGELOG v8.0.0 — ready for merge
- F5+F6 - OpenClaw skill, Claude agent, workflows, MCP configs, CLI, package.json, README
- F4 - Playwright browser automation layer (loader, roller, scraper)
- F3 - MCP server with 5 tools (generate, template, validate, playwright, preview)

## 🐛 Corecții
- resolve symlink in CLI entry point so global bin works
- resolve scrapeGenerator wrapper bug, fix all test suites, remove Groq deps

## 📚 Documentație
- remove Groq/Pollinations, update README & configs for 100% local generation
- update skill.json and SKILL.md with scrape_generator action and web UI
- add UI command to README quick start and CLI reference

## 🔧 Altele
- add taste profile configuration

