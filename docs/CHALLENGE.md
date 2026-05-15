# IBM Bob Hackathon — Single Consolidated Guide

> Consolidated from the attached **IBM Bob Hackathon Guide** and the hackathon page content provided in the prompt. Use this as the team's single reference for setup, build rules, submission requirements, judging, and final checks.

---

## 1. Critical deadline

**Registration closes:** **May 15, 2026 at 7:00 AM ET / 1:00 PM CET**

After that time, no new participants can enroll or be approved for the hackathon.

---

## 2. Executive summary

The hackathon challenge is to build a proof-of-concept solution using **IBM Bob**, an AI-powered development partner that works with complete repository context.

The core theme is:

> **Turn idea into impact faster**

Your project should show how IBM Bob helps developers or builders work faster, smarter, and with more confidence. Suitable project directions include codebase onboarding, documentation generation, test generation, repetitive task reduction, debugging, modernization, or any practical workflow accelerator.

### Non-negotiable items

- **IBM Bob IDE must be used.**
- The final solution must **clearly demonstrate meaningful use of IBM Bob**.
- Projects that do not show meaningful IBM Bob usage may be disqualified or scored poorly.
- The final GitHub repository must be **public**.
- The repository must include an exported IBM Bob report / task session evidence.
- Each team member must export all relevant Bob task session reports used for the project.
- Do not commit credentials, API keys, secrets, personal information, client data, confidential company data, or unsupported data sources.

---

## 3. Challenge details

### Challenge statement

Design and build a proof-of-concept solution using **IBM Bob** to help people work faster every day.

Examples of problems your solution might address:

- Getting up to speed on an existing codebase quickly.
- Generating documentation.
- Generating or improving tests.
- Reducing repetitive development work.
- Automating boilerplate creation.
- Refactoring or modernizing code.
- Explaining logic and component relationships.
- Streamlining multi-step engineering workflows.

### What IBM Bob is expected to contribute

Your submission should show IBM Bob being used as a development partner that can:

- Understand intent.
- Read full repository context.
- Explain logic clearly.
- Automate complex transformations.
- Streamline multi-step development work.
- Help builders at any skill level deliver higher-quality software efficiently.

---

## 4. Eligibility and technology rules

### Required technology

| Technology | Status | Notes |
|---|---:|---|
| IBM Bob IDE | **Required** | Must be a core component of the build process and demonstrated in the submission. |
| IBM Bob task/session reports | **Required** | Must be exported and included in the public GitHub repo. |
| IBM Bob Shell | Optional | CLI interface for Bob. Useful for automation, scripting, and terminal workflows. |
| IBM watsonx Orchestrate | Optional / check note below | Useful for agent workflows and orchestration. See inconsistency note. |
| IBM watsonx.ai | Optional | Useful for Prompt Lab, foundation-model inference, agents, APIs, and SDKs. |
| Other frameworks/technologies | Allowed | Any framework or technology is allowed if product usage policies and rules are followed. |

### Important inconsistency to verify

Most guide sections describe **watsonx Orchestrate** and **watsonx.ai** as optional. One section of the guide says “watsonx Orchestrate is a required product,” while the same section labels it “Optional.”

**Practical interpretation:** Treat **IBM Bob IDE** as mandatory. Treat watsonx products as optional unless the hackathon organizers clarify otherwise. If your team does not use watsonx Orchestrate, consider asking organizers to confirm that this will not affect eligibility.

---

## 5. Judging criteria

Your project will be judged on:

### 1. Application of Technology

How complete and well thought-out the project is, with clear application of IBM Bob.

**To score well:**

- Show Bob used for meaningful development tasks, not just minor prompts.
- Include Bob task reports in `bob_sessions/`.
- Explain where Bob changed or accelerated your workflow.
- Demonstrate repository-context usage.
- Show Bob-assisted implementation, refactoring, documentation, test generation, code explanation, or similar concrete work.

### 2. Presentation

Clarity and effectiveness of the project presentation.

**To score well:**

- Use a concise story: problem → solution → how Bob helped → demo → impact.
- Include a clean video demo.
- Include a slide deck that clearly shows Bob’s role.
- Highlight submission artifacts, repo structure, and exported Bob report.

### 3. Business Value

Impact and practical value, especially how well the solution addresses a high-priority issue.

**To score well:**

- Quantify the time saved or effort reduced.
- Explain the target user.
- Show why the problem matters.
- Describe how the solution could be adopted in a real workflow.

### 4. Originality

Uniqueness and creativity of the solution and how Bob is applied.

**To score well:**

- Avoid building a generic chatbot unless it has a distinctive workflow and clear Bob-driven development story.
- Show a novel use of repository context, agent workflows, testing, documentation, modernization, or automation.
- Demonstrate thoughtful integration with real developer or business workflows.

---

## 6. Required submission package

### Basic information

Prepare the following:

- Project title.
- Short description.
- Long description.
- Technology and category tags.

### Cover image and presentation

Prepare the following:

- Cover image.
- Video presentation.
- Slide presentation.

### App hosting and code repository

Prepare the following:

- Public GitHub repository.
- Exported IBM Bob report / Bob task session reports.
- Demo application platform.
- Application URL.

### Public GitHub repository requirements

Your public GitHub repository should include:

- All project code.
- Files and code where IBM Bob assisted development.
- Exported IBM Bob task history markdown files.
- Screenshots of Bob task session consumption summaries.
- A `bob_sessions/` folder containing all Bob evidence.
- A clear README describing the project, setup, usage, and Bob’s role.

**Warning:** A private GitHub repository may prevent judges from reviewing the full project and may lower the score.

---

## 7. Mandatory `bob_sessions/` folder

The guide says each team member must export and upload all relevant Bob task session reports as part of the project submission. These reports must be included in the final code repository.

Create this folder in your repository:

```text
bob_sessions/
```

Recommended internal structure:

```text
bob_sessions/
  README.md
  member-1/
    2026-05-xx-task-01-history.md
    2026-05-xx-task-01-consumption-summary.png
    2026-05-xx-task-02-history.md
    2026-05-xx-task-02-consumption-summary.png
  member-2/
    2026-05-xx-task-01-history.md
    2026-05-xx-task-01-consumption-summary.png
```

### What to include in `bob_sessions/README.md`

```md
# IBM Bob Session Evidence

This folder contains exported IBM Bob task history markdown files and task session consumption screenshots used for the hackathon submission.

## Team members

| Team member | Bob account email | Relevant sessions included |
|---|---|---:|
| Name | email@example.com | 3 |

## Session summary

| File | Purpose | Project feature affected |
|---|---|---|
| member-1/2026-05-xx-task-01-history.md | Bob helped analyze repository architecture | Architecture documentation |
| member-1/2026-05-xx-task-02-history.md | Bob generated tests | Test suite |
```

---

## 8. How to export Bob task session reports

Follow this process for every Bob task/session relevant to your project.

1. Create a folder named `bob_sessions` in the project repository.
2. Open Bob IDE.
3. In Bob IDE’s chat interface, select **Views and More Actions**.
4. Select **History**.
5. In the History view, confirm that you are in the correct project workspace and that it is current.
6. If your submission uses tasks from multiple workspaces, select **All** to view tasks across all relevant workspaces.
7. In the task history list, select a task related to your project submission.
8. The selected task opens in the chat panel.
9. Select the task header.
10. A task session consumption summary is displayed.
11. Take a screenshot of the task session consumption summary.
12. From the same summary view, select the **Export task history** icon.
13. Download the task history as a markdown file.
14. Repeat this process for all relevant tasks.
15. Upload all task session consumption screenshots and exported task history markdown files into `bob_sessions/`.
16. Before submitting, verify that the final repository includes all required screenshots and task history reports.

### Security warning before exporting

Before exporting Bob reports and uploading them to GitHub:

- Remove all credentials and API keys from your code.
- Remove secrets from prompts, logs, screenshots, reports, config files, and `.env` examples.
- Review Bob-exported markdown files for leaked credentials.
- Review task session screenshots for visible secrets.
- Run secret scanning locally if possible.

If IBM Bob or IBM Cloud service credentials are detected in the public repository, IBM Security may deactivate account access.

---

## 9. Recommended final repository structure

Use a structure like this:

```text
project-root/
  README.md
  LICENSE
  .gitignore
  .env.example
  package.json / pyproject.toml / requirements.txt / etc.
  src/
  tests/
  docs/
    architecture.md
    bob-usage.md
    data-sources.md
    demo-script.md
  bob_sessions/
    README.md
    member-1/
    member-2/
  presentation/
    slides.pdf
    slides.pptx
  assets/
    cover-image.png
    screenshots/
  demo/
    demo-notes.md
  SECURITY.md
```

### Strongly recommended files

| File | Purpose |
|---|---|
| `README.md` | Main project explanation, setup, demo, IBM Bob usage, submission links. |
| `docs/bob-usage.md` | Human-readable explanation of how Bob was used. |
| `bob_sessions/` | Required exported Bob evidence. |
| `docs/data-sources.md` | List of datasets, data licenses, source websites, and compliance notes. |
| `.env.example` | Safe placeholder environment variables only; no real secrets. |
| `SECURITY.md` | Secret handling and data-safety notes. |
| `tests/` | Demonstrates quality and engineering discipline. |
| `presentation/` | Slide deck and supporting material. |

---

## 10. README template for submission repository

```md
# Project Title

## Short Description

One or two sentences describing the project and the problem it solves.

## Long Description

Explain:

- The problem.
- Target users.
- Why the problem matters.
- What the solution does.
- How IBM Bob was used.
- What impact the solution creates.

## Challenge Alignment

This project addresses the IBM Bob Hackathon theme: **Turn idea into impact faster**.

## IBM Bob Usage

IBM Bob was used to:

- Analyze repository structure.
- Explain existing logic.
- Plan implementation.
- Generate or refactor code.
- Generate documentation.
- Generate tests.
- Review code and suggest improvements.

See `bob_sessions/` for exported IBM Bob task histories and session consumption screenshots.

## Tech Stack

- IBM Bob IDE
- [Framework/library]
- [Optional IBM watsonx Orchestrate]
- [Optional IBM watsonx.ai]
- [Hosting platform]

## Demo

- Live application URL: [URL]
- Demo video: [URL]
- Slide deck: [URL or path]

## Setup

```bash
# Example
cp .env.example .env
npm install
npm run dev
```

## Running Tests

```bash
npm test
```

## Repository Structure

```text
src/
tests/
docs/
bob_sessions/
presentation/
```

## Data Sources and Compliance

See `docs/data-sources.md`.

## Security Notes

No production credentials, IBM Cloud API keys, Bob credentials, personal information, client data, or confidential data are committed to this repository.
```

---

## 11. IBM Bob account setup

### Access requirement

To use the hackathon-provisioned IBM Bob account, participants must be registered for the hackathon.

### Use the hackathon-provisioned account

If you already have personal Bob access, use only the hackathon-provisioned Bob account for this event. This prevents consuming usage from your personal Bob account.

### Confirm your Bob account

At the start of the hackathon, registered participants receive an email invite from the IBM Bob team.

Check the email address used for hackathon registration. Search inbox and spam/junk for “IBM Bob.”

The correct invite should indicate something like:

- You have been added as a team member to `ibm-hackathon-xxx`.
- Bob Plan: Enterprise plan.

The team name in the Bob account is only for Bob account provisioning and is not related to your hackathon team formation.

### IBMid

An IBMid is required to access IBM Bob. Create one using the same email used for hackathon registration.

---

## 12. Bobcoins and usage management

### Bobcoin allocation

For the hackathon, **40 Bobcoins** are automatically applied to each hackathon-provisioned IBM Bob account.

Bobcoins are intended to be sufficient for a compelling proof-of-concept submission.

### Important usage rule

When Bobcoin usage reaches 100%, no additional Bobcoins will be provided as part of the hackathon.

You can continue working on your project and final submission, but you should plan Bob usage carefully.

### Team strategy

- Divide Bob-heavy tasks among team members.
- Use each team member’s allocation strategically.
- Use Bob for high-value tasks: planning, architecture understanding, implementation, test generation, refactoring, and documentation.
- Avoid wasting Bobcoins on repeated vague prompts.
- Use Bob’s prompt enhancement and project context features to reduce retries.

### Monitor Bobcoin usage

You can monitor Bobcoin usage in two ways:

1. **Bob admin portal**
   - Log in to the Bob admin portal.
   - If you have personal Bob accounts, select the hackathon instance named similar to `ibm-coding-challenge-xxx`.
   - Bobcoin usage appears in the Teams section.

2. **Bob IDE**
   - Open Bob IDE.
   - Select the **Settings** icon.
   - Under **General**, view Bobcoin usage.
   - If multiple accounts exist, ensure the selected team is the hackathon instance, similar to `ibm-coding-challenge-xxx`.

---

## 13. Bob IDE setup and usage

### Bob IDE is required

You must use Bob IDE for this hackathon. You must export Bob task session reports for judging.

### Install Bob IDE

Follow the Bob IDE installation instructions provided by IBM. Ensure your system meets minimum requirements.

### Sign in to Bob IDE

1. Open Bob IDE.
2. Select **Log in to Bob**.
3. Complete IBMid authentication in the browser.
4. After authentication, the Bob chat interface appears.
5. If you have personal Bob accounts, switch to the hackathon-provisioned account:
   - Open **Settings**.
   - Go to **General**.
   - Select the hackathon team/instance, similar to `ibm-coding-challenge-xxx`.

### Network issue note

If you experience outbound network issues, you may need to configure firewall settings for Bob.

---

## 14. IBM Bob features useful for the hackathon

Use these features deliberately and document them in your submission.

| Feature | How it can help your hackathon project |
|---|---|
| Chat interface | Main natural-language interface for repository-aware development tasks. |
| Modes | Specialized personas for planning, coding, orchestration, or task-specific work. |
| Custom modes | Tailor Bob for your workflow, e.g., product manager, reviewer, testing specialist. |
| Auto-approve | Speeds up repetitive confirmations but increases security risk; use carefully. |
| Custom instructions | Enforce coding standards, documentation style, test expectations, and project rules. |
| MCP servers | Connect Bob to external tools and services through Model Context Protocol. |
| Context mentions | Use `@` to reference specific files, folders, problems, and project components. |
| Security guidelines | Follow safe practices because Bob can interact with code and systems. |
| Bob tips | Real-time quality findings and refactoring suggestions. |
| Code actions | Quick fixes, refactorings, and contextual AI suggestions. |
| Next Edit | Code completions and likely next edits directly in the editor. |
| Slash commands | Automate repetitive workflows with simple markdown command files. |
| Checkpoints | Non-destructive exploration and rollback for AI-generated changes. |
| Code reviews | Bob reviews code from the IDE before commits. |
| Commit messages | Generate meaningful commit messages based on staged changes. |
| Pull requests | Generate PRs and PR descriptions from IDE context. |
| Enhance prompt | Refines prompts to make them clearer and more specific. |
| Literate coding | Write natural-language instructions in code; Bob generates contextual implementation. |
| Skills | Reusable instruction sets for repeatable workflows. |

### Suggested Bob usage pattern

For every meaningful project feature, capture Bob involvement:

1. Ask Bob to inspect relevant repository context.
2. Ask Bob to plan the change.
3. Ask Bob to implement or refactor.
4. Ask Bob to generate tests.
5. Ask Bob to review the final code.
6. Export that session to `bob_sessions/`.
7. Summarize the result in `docs/bob-usage.md`.

---

## 15. Bob Shell option

Bob Shell is optional. It brings Bob’s AI capabilities to the command line.

Use it for:

- Terminal-based assistance.
- Debugging.
- Code improvement.
- File creation.
- Documentation generation.
- Learning new concepts.
- Automation, scripting, and batch processing.

### Bob Shell modes

- **Interactive session:** conversational terminal interface.
- **Non-interactive session:** direct command-line usage without entering a full chat session.

Bob Shell still requires authentication through IBMid.

---

## 16. Data rules and restrictions

Participants must bring their own datasets where needed.

### Required data practices

- Teams are responsible for ensuring data compliance.
- Public website data may be used only if the terms allow commercial use.
- Keep a list of websites and sources used.
- Get approval for any data or assets not owned by the team.

### Prohibited data

Do not use:

- Company confidential data.
- Data without permission from the data owner.
- Client data.
- Data containing personal information (PI).
- Data obtained from social media.

### Recommended `docs/data-sources.md`

```md
# Data Sources and Compliance

| Source | URL / Reference | License / Terms | Commercial use allowed? | Data contains PI? | Notes |
|---|---|---|---|---|---|
| Example dataset | https://example.com | MIT / Public | Yes | No | Used for demo only |

## Compliance Statement

This project does not use client data, personal information, confidential company data, or data obtained from social media.
```

---

## 17. Credentials, secrets, and public repository safety

### Never commit

- IBM Cloud API keys.
- IBM Bob credentials.
- IAM tokens.
- Service credentials.
- `.env` files with real values.
- Access tokens in screenshots.
- Credentials in Bob-exported markdown reports.
- Credentials in notebooks.
- Credentials in commit history.

### Use placeholders

Create `.env.example` only:

```bash
IBM_CLOUD_API_KEY=replace_me
WATSONX_PROJECT_ID=replace_me
WATSONX_ENDPOINT_URL=replace_me
```

### Before final submission

Run a secret-safety checklist:

- Search for `apikey`, `api_key`, `token`, `secret`, `password`, `bearer`, `iam`, `credentials`.
- Inspect screenshots manually.
- Inspect Bob session exports manually.
- Inspect notebooks and generated files.
- Ensure `.env` is ignored.
- Ensure commit history does not contain secrets.
- Remove, rotate, and replace any exposed credentials immediately.

### IBM Cloud credential exposure consequences

If IBM Cloud credentials are detected in a public repository or public platform:

- The credential will be deactivated immediately.
- Hackathon cloud account access may be suspended.
- You must remove the exposed credential from all public sources.
- You must rotate and replace the credential.
- You must confirm remediation with hackathon support and request cloud account access again.

---

## 18. IBM watsonx / IBM Cloud setup

IBM watsonx products are optional in most guide sections and require a hackathon-provisioned IBM Cloud account.

### Account requirement

To use IBM watsonx products:

- You must be registered for the hackathon.
- You must request a preconfigured IBM Cloud account.
- Use the same email used for hackathon registration.
- Use the hackathon-provisioned IBM Cloud account, not a personal account.

### Teaming note

If working in a team, collaborate using **one team member’s cloud account**. Adding or removing team members is not supported on hackathon-provisioned IBM Cloud accounts.

### Request IBM Cloud account

1. Visit the hackathon IBM Cloud account request URL:
   `https://www.ibm.com/account/reg/us-en/signup?formid=urx-54370`
2. Create or log in with IBMid using the hackathon registration email.
3. Verify email using the 7-digit code.
4. Verify name and email.
5. Select **Request account**.
6. If you see “Submission error Unable to verify registration,” you are not registered for the hackathon and cannot request the account.
7. After successful request, watch for the IBM Cloud invite email.

### Join IBM Cloud account

1. Check the inbox used for hackathon registration.
2. Search for “IBM Cloud” if needed.
3. Click **Join Now** in the email.
4. Review account and personal information.
5. Accept the account notice.
6. Click **Join Account**.
7. Complete authentication.
8. Confirm you land in the IBM Cloud dashboard.
9. If you are redirected to a personal IBM Cloud account, switch to the `xxxxxxx - watsonx` account from the account dropdown.

### Available IBM Cloud services

The provisioned IBM Cloud account is preconfigured only with services required for the hackathon. You cannot configure new services or modify existing permissions.

Optional IBM Cloud services listed in the guide:

- Natural Language Understanding.
- Speech-to-Text.
- Text-to-Speech.
- Cloudant.

If you encounter permission or catalog access issues, the service may not be required or available for the hackathon.

### IBM Cloud credits

- **$80 credits** are automatically applied to the provisioned IBM Cloud account.
- Email notifications are sent at **25%**, **50%**, and **80%** credit usage.
- Notifications are sent once per hour, so credits may be exhausted before an alert arrives.
- At **100% usage**, the account is suspended.
- You can appeal suspension through the form shared in the suspension notification email.
- Back up work regularly.

---

## 19. IBM watsonx Orchestrate notes

IBM watsonx Orchestrate is an AI-powered platform for creating, configuring, deploying, and managing intelligent agents and assistants.

### What it can do

- Build and deploy agents.
- Automate tasks such as scheduling, data entry, and approvals.
- Start small and scale workflows.
- Use guided UI for agent creation and management.
- Create no-code and low-code workflows.
- Coordinate multiple agents.
- Embed agents in applications.

### Out-of-scope Orchestrate capability

Do not use:

- **Build with AI (Preview)**

### Access watsonx Orchestrate

1. In IBM Cloud dashboard, open the navigation menu.
2. Select **Resource list**.
3. Expand **AI / Machine Learning**.
4. Select **watsonx-Hackathon Orchestrate** service.
5. Select **Launch watsonx Orchestrate**.
6. You should see the watsonx Orchestrate platform and a new chat window.

### Orchestrate features to consider

| Feature | Use in hackathon |
|---|---|
| Agent catalog | Discover prebuilt agents and tools. |
| Agent builder | Create and customize agents. |
| Agent profile | Define purpose, role, and capabilities. |
| AI model selection | Choose a model based on accuracy, cost, and latency. |
| Welcome message and starters | Guide users into the workflow. |
| Knowledge | Add domain context from files or repositories. |
| Tools | Enable agents to retrieve data, call APIs, or trigger workflows. |
| Multi-agent orchestration | Add collaborator agents for shared goals. |
| Instructions | Control behavior and response policy. |
| Channels | Connect agents to chat, messaging, or other user-facing channels. |
| Rich responses | Use structured, multimedia, or UI-friendly responses. |
| Deployment | Make agents available in live environments. |
| Embedded chat | Place agents in your web application. |
| ADK | Build customizable agents using YAML/JSON and Python tools. |

### Tool-building options

Orchestrate tools can be added through:

- Agentic workflows.
- Catalog tools.
- Local instance tools.
- External MCP server tools.
- OpenAPI tools.

---

## 20. IBM watsonx.ai notes

IBM watsonx.ai is an AI studio for experimenting with foundation models, prompt engineering, agents, APIs, SDKs, and application integration.

### Credit consumption

watsonx.ai usage consumes IBM Cloud credits.

Important cost notes from the guide:

- Foundation model inference consumes tokens measured as Resource Units.
- **1,000 tokens = 1 RU**.
- **Each RU costs $0.0001 USD**.
- Jupyter Notebook runtimes are billed by Capacity Unit Hours.
- Notebook runtimes are billed at **$1.02 USD per CUH**.
- Use lower runtime environments where possible.

### Available watsonx.ai scope

The platform is preconfigured with only services needed for the hackathon.

### Out-of-scope watsonx.ai features

Do not use:

- Agent Lab (Beta).
- Bring your own model.
- Fine tuning models.
- AutoAI pipeline.
- AI governance.
- Evaluation Studio.
- SPSS Modeler.

### Do not use these watsonx.ai models

The guide lists the following models as out of scope and says using them can negatively impact judging:

- `llama-3-405b-instruct`
- `mistral-medium-2505`
- `mistral-medium-2502` — appears in another part of the guide; safest interpretation is to avoid this listed Mistral medium variant as well.
- `mistral-small-3-1-24b-instruct-2503`

### Access Prompt Lab

1. Log in to watsonx.ai with the IBM Cloud account email.
2. Confirm account name is similar to `xxxxxxx - watsonx`.
3. Confirm region is **Dallas**.
4. Select **Open Prompt Lab** on the “Chat and build prompts with foundational models” widget.
5. Take or skip the tour.
6. Use the Prompt Lab editor.

### Prompt Lab capabilities

Use Prompt Lab to:

- Experiment with foundation models.
- Explore sample prompts.
- Tune model parameters.
- Save and share prompts.
- View code for API calls.
- Build prototypes before moving to API/SDK integration.

### Selecting models

1. Open the AI Model dropdown.
2. Select **View all foundation models**.
3. Clear filters if needed.
4. Choose a supported model.
5. Avoid the out-of-scope models listed above.
6. Bigger models are not always better; smaller models may be more cost-effective.

---

## 21. watsonx.ai API / SDK access

To call watsonx.ai APIs or SDKs, you need:

- Project ID.
- Endpoint URL.
- API key.

### Get developer access values

1. Go to the watsonx.ai home page.
2. Scroll to **Developer access**.
3. Select the project or deployment space dropdown.
4. Choose **watsonx Hackathon Sandbox** or the project you are using.
5. Copy the project ID.
6. Confirm the endpoint URL uses the Dallas region.
7. Select **Create API key**.
8. Enter a name and optional description.
9. Choose **Disable the leaked key**.
10. Create and securely save the API key.

### API key safety

- Never commit the API key.
- Never paste it into a public issue, public chat, or report.
- Store locally in `.env`.
- Commit only `.env.example` with placeholders.

### Generate an IAM access token

Use an API key to generate an IAM token.

```bash
curl -X POST 'https://iam.cloud.ibm.com/identity/token' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  -d 'grant_type=urn:ibm:params:oauth:grant-type:apikey&apikey=MY_APIKEY'
```

Expected response shape:

```json
{
  "access_token": "eyJhbGciOiJIUz......sgrKIi8hdFs",
  "refresh_token": "not_supported",
  "token_type": "Bearer",
  "expires_in": 3600,
  "expiration": 1473188353,
  "scope": "ibm openid"
}
```

IAM tokens are valid for up to 60 minutes. Regenerate when expired.

### Programmatic options

Prompt code can be viewed from Prompt Lab:

1. Open Prompt Lab editor.
2. Select the **View code** icon `</>`.
3. Choose cURL, Node.js, or Python.
4. Replace `${YOUR_ACCESS_TOKEN}` with a valid IAM access token.

watsonx.ai API capabilities listed in the guide include:

- Chat.
- Agent-driven chat.
- Tool calling.
- Text generation.
- Time series.
- Text rerank.
- Embeddings.
- Text extraction.

---

## 22. Saving and exporting watsonx.ai work

The hackathon-provisioned IBM Cloud account will be deactivated after completion of the hackathon. Save work before the end.

### Save Prompt Lab session

1. In Prompt Lab, select **Save work**.
2. Select **Save as**.
3. Choose **Prompt session**.
4. Enter a name.
5. Check **View in project after saving**.
6. Select **Save**.

You can also save as:

- Prompt template.
- Notebook.

### Export watsonx.ai project

1. Go to the project **Overview** tab.
2. Select **Export or import project**.
3. Choose **Export project**.
4. Select all exportable assets.
5. Confirm sensitive information has been removed.
6. Select **Continue export**.
7. Download the generated zip.

Note: Work saved as a Project session cannot be exported.

---

## 23. Example project ideas

You are not limited to these, but they are aligned with the guide.

### 1. Code understanding and onboarding accelerator

Use IBM Bob to analyze repositories and explain:

- What the code does.
- How components interact.
- Where critical logic lives.
- What new developers should learn first.

Optional watsonx usage:

- watsonx.ai summarizes insights for different audiences.
- watsonx Orchestrate coordinates onboarding checklist generation.

### 2. Automated documentation and test companion

Use IBM Bob to review application logic and generate:

- API documentation.
- Architecture notes.
- Unit tests.
- Integration tests.
- Regression test scaffolds.

Optional watsonx usage:

- watsonx.ai adjusts documentation tone or structure.
- watsonx Orchestrate manages doc/test update workflows.

### 3. Repetitive task and boilerplate reduction assistant

Use IBM Bob to reduce repetitive engineering work:

- Boilerplate generation.
- Config updates.
- Repeated refactoring.
- Template creation.
- Multi-file consistency changes.

Optional watsonx usage:

- watsonx Orchestrate coordinates related tasks or progress tracking.

### 4. Intelligent debugging and issue insight solution

Use IBM Bob to:

- Explain execution flow.
- Identify likely root causes.
- Compare changes.
- Summarize bug-introducing patterns.

Optional watsonx usage:

- watsonx.ai identifies patterns across incidents.
- watsonx Orchestrate routes findings to issue workflows.

### 5. Guided modernization and improvement planner

Use IBM Bob to:

- Assess code quality.
- Identify outdated patterns.
- Suggest modernization tasks.
- Refactor complex logic.
- Generate migration plans.

Optional watsonx usage:

- watsonx.ai scores or categorizes opportunities.
- watsonx Orchestrate sequences modernization tasks.

---

## 24. Recommended build workflow

### Phase 1 — Define the project

- Pick one high-priority workflow problem.
- Define the target user.
- Define the measurable benefit.
- Decide how Bob will be visibly used.
- Decide whether watsonx is needed.

### Phase 2 — Prepare repository

- Create public or private repo during development; make public before submission.
- Add `.gitignore`.
- Add `.env.example`.
- Add `docs/data-sources.md`.
- Add `bob_sessions/` early.
- Add `docs/bob-usage.md` early.

### Phase 3 — Use Bob deliberately

Use Bob for meaningful project tasks:

- Repo analysis.
- Architecture explanation.
- Planning.
- Implementation.
- Refactoring.
- Test generation.
- Documentation generation.
- Code review.

Export relevant task sessions as you go.

### Phase 4 — Build MVP

- Implement the core workflow.
- Add a clean demo path.
- Add tests for critical logic.
- Add docs.
- Add sample inputs or demo data.

### Phase 5 — Polish submission

- Add final README.
- Add cover image.
- Record demo video.
- Create slide deck.
- Export Bob sessions.
- Check secrets.
- Make repo public.
- Verify app URL works.

---

## 25. How to demonstrate IBM Bob convincingly

Judges need to see Bob’s meaningful role. Include evidence in multiple places.

### In the README

Add a section titled **IBM Bob Usage** with bullet points like:

```md
## IBM Bob Usage

IBM Bob was used as the primary development partner for this project. Key uses included:

1. Repository analysis and architecture explanation.
2. Planning the implementation approach.
3. Generating the initial service/module structure.
4. Refactoring complex logic.
5. Generating unit tests.
6. Generating project documentation.
7. Reviewing code before final submission.

The exported Bob sessions and consumption screenshots are included in `bob_sessions/`.
```

### In the video

Show or mention:

- Bob IDE usage.
- The problem Bob helped solve.
- Before/after workflow.
- A specific task where Bob saved time.
- The `bob_sessions/` folder in the GitHub repo.

### In the slides

Add a slide titled **How IBM Bob Powered This Project**.

Recommended slide bullets:

- Used Bob to understand repository context.
- Used Bob to plan and implement multi-file changes.
- Used Bob to generate tests and documentation.
- Used Bob to review code and improve maintainability.
- Exported task reports included in public GitHub repository.

---

## 26. Presentation structure

Recommended slide deck:

1. Title slide.
2. Problem statement.
3. Target user and pain point.
4. Solution overview.
5. Architecture.
6. How IBM Bob was used.
7. Demo flow.
8. Business value / impact.
9. Originality / differentiator.
10. Tech stack.
11. Challenges and future work.
12. Links: GitHub repo, app URL, video.

Recommended video structure:

1. 10–15 seconds: problem.
2. 15–30 seconds: solution overview.
3. 60–120 seconds: product demo.
4. 30–45 seconds: how Bob was used.
5. 15–30 seconds: business value and closing.

---

## 27. Final submission checklist

### Required content

- [ ] Project title.
- [ ] Short description.
- [ ] Long description.
- [ ] Technology tags.
- [ ] Category tags.
- [ ] Cover image.
- [ ] Video presentation.
- [ ] Slide presentation.
- [ ] Public GitHub repository.
- [ ] Demo application platform selected.
- [ ] Application URL provided.

### IBM Bob evidence

- [ ] IBM Bob IDE was used.
- [ ] Bob is clearly demonstrated in the solution story.
- [ ] Each team member exported relevant Bob task histories.
- [ ] Each relevant Bob session has a consumption-summary screenshot.
- [ ] All Bob exports are in `bob_sessions/`.
- [ ] `bob_sessions/README.md` explains the included sessions.
- [ ] README links or refers to `bob_sessions/`.

### Repository quality

- [ ] Repo is public.
- [ ] README is complete.
- [ ] Setup instructions work.
- [ ] Demo instructions are clear.
- [ ] Tests are included or limitations are documented.
- [ ] Architecture is documented.
- [ ] Data sources are documented.
- [ ] License is included if appropriate.

### Security and compliance

- [ ] No real `.env` file committed.
- [ ] `.env.example` uses placeholders only.
- [ ] No IBM Cloud API keys committed.
- [ ] No Bob credentials committed.
- [ ] No IAM tokens committed.
- [ ] No secrets visible in screenshots.
- [ ] No secrets visible in Bob-exported markdown files.
- [ ] No client data used.
- [ ] No personal information used.
- [ ] No confidential company data used.
- [ ] No social-media data used.
- [ ] Public website data terms allow commercial use.
- [ ] Data source list is included.

### watsonx checks, if used

- [ ] Correct hackathon IBM Cloud account used.
- [ ] Account switched from personal account if needed.
- [ ] Dallas region confirmed for watsonx.ai.
- [ ] Out-of-scope watsonx.ai features avoided.
- [ ] Out-of-scope models avoided.
- [ ] Build with AI Preview in Orchestrate not used.
- [ ] IBM Cloud credits monitored.
- [ ] watsonx.ai work exported/backed up.
- [ ] No cloud credentials committed.

---

## 28. Disqualification and score-risk checklist

Avoid these:

- [ ] Submitting a project that does not meaningfully use IBM Bob.
- [ ] Forgetting to export Bob task session reports.
- [ ] Omitting the `bob_sessions/` folder.
- [ ] Submitting a private GitHub repo.
- [ ] Committing credentials or API keys.
- [ ] Using client data.
- [ ] Using personal information.
- [ ] Using social media data.
- [ ] Using confidential company data without permission.
- [ ] Using data from public websites without checking commercial-use terms.
- [ ] Using out-of-scope watsonx.ai models.
- [ ] Using out-of-scope watsonx.ai features.
- [ ] Relying on unavailable IBM Cloud services.
- [ ] Exhausting Bobcoins too early through vague or repeated prompts.
- [ ] Exhausting IBM Cloud credits without backups.

---

## 29. Quick one-page version for the team

### Must do

- Use IBM Bob IDE.
- Show meaningful Bob usage.
- Export Bob task reports.
- Put exports and screenshots in `bob_sessions/`.
- Submit public GitHub repo.
- Include cover image, video, slide deck, app URL.
- Remove all credentials and secrets.

### Must not do

- Do not submit a private repo.
- Do not leak IBM Bob or IBM Cloud credentials.
- Do not use client data, PI, social media data, or confidential data.
- Do not use out-of-scope watsonx.ai models/features.

### Best way to win

- Pick a specific high-value workflow problem.
- Make Bob’s role obvious and central.
- Show before/after productivity improvement.
- Keep the demo simple and reliable.
- Make the repository judge-friendly.
- Provide clear evidence in `bob_sessions/`.

---

## 30. Source notes

This consolidated guide is based on:

- The attached `Lablab-IBM-Bob-hackathon-guide-May-2026.pdf`.
- The hackathon page content provided in the prompt, including registration deadline, challenge statement, submission items, Bob report requirement, and judging criteria.

