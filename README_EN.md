# ARTEK Homepage

[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL%203.0-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare)](https://workers.cloudflare.com/)

***ARTEK Homepage*** is a modern enterprise website project built with *React* and *Carbon Design System*, featuring multi-language support.

🌐 **Live Site:** [www.artek.tc](https://www.artek.tc)

---

## 🏗️ Architecture

The entire system runs on `Cloudflare Pages` and `Workers` in production environment.

### Three-Layer Architecture

The `ARTEK Homepage` project architecture can be explained comprehensively with three main concepts:

- **React Frontend** is the user interaction layer and manages the user interface.
- **Workers** layer consists of the system's two backend services. Their code lives on branches of their own in this repository:
  - *Mail Worker* delivers the messages of the contact form by email ([`workers/mail-worker`](https://github.com/ARAS-Workspace/artek-homepage/tree/workers/mail-worker)).
  - *AI Worker* answers the questions asked to the AI Assistant with Claude, based on the site's own text ([`workers/ai-worker`](https://github.com/ARAS-Workspace/artek-homepage/tree/workers/ai-worker)).
- **Scripts & Tools** consists of tools supporting development and production processes. The build scripts, the prerender and the tests come from the `tools` branch of the [www-framework](https://github.com/ARAS-Workspace/www-framework) repository. The site's own scripts stand under `scripts/`: the ones that prepare the brand assets, and the tests of the contact form.

```mermaid
  graph LR
    Homepage[ARTEK Homepage]

    Homepage --> Frontend[React Frontend]
    Homepage --> Workers[Workers]
    Homepage --> Scripts[Scripts & Tools]

    Workers --> MailWorker[Mail Worker]
    Workers --> AIWorker[AI Worker]
```

### Data Flow & Integrations

```mermaid
flowchart TB
    User["User"] -- Request --> CFPages["Cloudflare Pages <br> _worker.js"]
    CFPages -- Serve Static Build --> Frontend["React Frontend"]
    Frontend -- Contact Form --> MailWorker["Mail Worker"]
    MailWorker -- Send Email --> Resend["Resend API"]
    Frontend -- AI Chat --> AIWorker["AI Worker"]
    AIWorker -- Read Site Text --> CFPages
    AIWorker -- Ask Claude --> Gateway["Cloudflare AI Gateway"]
    AIWorker -- Save Turn --> D1[("Cloudflare D1")]
    Frontend -- Update UI --> CFPages
    CFPages -- Response --> User

    style CFPages fill:#F38020,stroke:#333,stroke-width:2px,color:#000000
    style Frontend fill:#BBDEFB,stroke:#333,stroke-width:2px,color:#000000
    style MailWorker fill:#F38020,stroke:#333,stroke-width:2px,color:#000000
    style AIWorker fill:#F38020,stroke:#333,stroke-width:2px,color:#000000
```

---

## 📁 Project Structure

The source of the site is split into three areas under `src/`: the shared modules, the site's own files and the pages.

```
artek-homepage/
├── base/          shared packages, Vite and TypeScript configuration, entry files (www-framework)
├── src/
│   ├── shared/    shared modules (www-framework)
│   ├── local/     the site's values, layout, menu, SEO and llms rules
│   ├── pages/     the pages, their own components and their content
│   └── router/    the route table
├── tools/         build scripts, the prerender and the tests (www-framework)
├── scripts/       the site's own scripts and tools
├── agents/        documents on how the content is built and updated (in Turkish)
├── public/        images, fonts and the province map
├── framework.sh   brings the shared branches
└── dist/          build output
```

`src/shared` takes nothing from the site's files, and `src/local` takes nothing from the pages. `npm run test:structure` checks this direction and the layout of the folders.

### Shared Modules

The parts that are not specific to the site live in the [www-framework](https://github.com/ARAS-Workspace/www-framework) repository. Each part is a branch of its own there, and it is a submodule in this repository.

| Folder       | Branch   | What it holds                                                                        |
|--------------|----------|--------------------------------------------------------------------------------------|
| `src/shared` | `shared` | Components, their texts and styles, the language and theme modules.                  |
| `tools`      | `tools`  | Build scripts, the prerender, the tests.                                             |
| `base`       | `base`   | The list of shared packages, the Vite and TypeScript configuration, the entry files. |

In a new clone these three folders are empty. The folders are filled first, then the packages are installed.

```bash
./framework.sh
```

```bash
npm ci
```

The build scripts and the `llms` generator have packages of their own.

```bash
npm --prefix tools/scripts ci
```

```bash
npm --prefix tools/agentic-data-builder ci
```

`./framework.sh update` brings the newest commit of each branch and installs the packages of the site and of the tools. The script's other functions, and how to change a shared part, are written in the [README](https://github.com/ARAS-Workspace/www-framework/blob/main/README.md) of www-framework.

### Adding a Page

1. Create the page's folder under `src/pages` and write the two bodies, `index.tr.mdx` and `index.en.mdx`. The first heading (`#`) is the title of the page.
2. Write the title and the description in `meta.json`, under `seo.tr` and `seo.en`.
3. Write `index.tsx`. `src/pages/kvkk/index.tsx` is a short example, `src/pages/services/consultancy/project/index.tsx` one with questions. The questions stand in `data/faq/data.tr.json` and `data/faq/data.en.json`.
4. Add the page to `src/router/index.tsx` with `lazy(() => import('@pages/...'))` and write its route. The build stops on a route whose page is taken another way.
5. Add the line of the menu to `src/local/nav/nav.ts`, and that of the consultancy pages' side menu to `src/local/sidenav/consultancy/consultancy.ts`. The labels are in the `lang` files of the same folders.
6. Run `npm run generate-llms` and commit the `llms.*.txt` files it writes. The root index (`src/pages/home/llms.tr.txt` and `llms.en.txt`) is written by hand. If the page is to be named there too, add its line to both files. If the body draws one of the site's own components, write the component's rule in `src/local/llms/lib/<Tag>.ts` and add its line to the table `src/local/llms/rules.ts`. If a component is left without a rule, the command names it and fails.
7. Run `npm run test:structure`, `npm run prod`, `npm run test:worker` and `npm run test:browser`. `npm run preview` shows the built site as it is served once deployed, at `http://localhost:8788`.

---

## 🤝 Why Open Source?

Those who conceal knowledge consume it, those who share it multiply it. Throughout history, humanity's greatest leaps have occurred when ideas could flow freely. Open source is the modern expression of this ancient truth.

An idea gains strength as it spreads. It matures through criticism. It grows as contributions are added.
This project aims to be a collective work of everyone who shows the courage to share
([always open](LICENSE)) to remain open not just today but tomorrow as well.

### AGPL-3.0 License & Ethical Obligation

This project is published under the **AGPL-3.0** license. This means that everyone who forks the project or uses it in their own projects is under the **ethical obligation** to keep their source code open. AGPL, the strongest version of GPL for applications providing services over a network, guarantees the continuation of open source philosophy.

**For our contribution policy:**
Please refer to the [CONTRIBUTING.md](CONTRIBUTING.md) file. (Note: This repository does not accept external contributions.)

**For detailed license information:**
Please review the [LICENSE](LICENSE) file.

---

## 📧 Contact

**ARTEK İnovasyon Arge Sanayi ve Tic. Ltd. Şti.**

- 🌐 Website: [www.artek.tc](https://www.artek.tc)
- 📧 For General Inquiries: info@artek.tc

**Developer Contact Information:**
- 👤 Rıza Emre ARAS
- 📧 r.emrearas@proton.me

---

> *"In the world, the truest guide for everything, for civilization, for life, for success is science and technology.*
> *Seeking a guide outside of science and technology is heedlessness, ignorance, and heresy."*
>
> — **Mustafa Kemal Atatürk**, September 22, 1924, Speech to the Teachers of İstiklal Trade School in Samsun
>
> <sub>[Atatürk's Speeches and Statements, Volume II, p.349, ATAM Publications](http://atam.gov.tr/wp-content/uploads/2024/03/Ataturkun-Soylev-ve-Demecleri-C2.pdf)</sub>

---

<!--suppress HtmlDeprecatedAttribute -->
<div align="center">

![ARTEK Logo](assets/logo-en-dark.png#gh-light-mode-only)
![ARTEK Logo](assets/logo-en-light.png#gh-dark-mode-only)

</div>

---

<div align="center">

 **© Artek İnovasyon Arge Sanayi ve Ticaret Limited Şirketi, All rights reserved.**

</div>