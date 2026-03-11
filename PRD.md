
# PRD: jMunchWorkbench

## 1. Overview

**Working title:** MunchBench
**Product type:** Local-first benchmark and demonstration app
**Primary purpose:** Show, with the same repo and same prompt, how a standard AI workflow compares against a j*Munch-enabled workflow in tokens, latency, precision of retrieval, and context shape.

The product presents a chat-style interface that feels like an AI coding assistant. A user selects a local or GitHub-cloned repository, asks a question about the project, and runs the prompt in two modes:

1. **Baseline mode**: plain AI workflow without jMRI/jCodeMunch/jDocMunch retrieval
2. **j Suite mode**: AI workflow augmented by jMRI-compliant retrieval using jCodeMunch for code and jDocMunch for documentation

The core product promise is simple: **same question, same repo, same model, visibly different retrieval behavior and cost profile**. jMRI provides the shared retrieval pattern of `discover()`, `search()`, `retrieve()`, and `metadata()`, with `_meta` telemetry on savings and timing. jCodeMunch and jDocMunch are the reference implementations of that model for code and docs respectively.

---

## 2. Problem Statement

AI agents often answer repository questions by reading whole files or large chunks of files, which creates heavy token waste, inflated latency, and polluted context windows. jMRI was defined specifically to replace brute-force file reading with structured retrieval: search for relevant IDs, then retrieve exact symbols or sections rather than loading broad file content.

jDocMunch exists because documentation-heavy workflows suffer from a “Documentation Tax,” where the model burns context budget scanning irrelevant prose instead of getting the exact authored section it needs. jDocMunch indexes documentation by heading hierarchy and retrieves exact section boundaries rather than whole files.

jCodeMunch solves the parallel problem for source code by indexing functions, classes, methods, and other symbols as addressable units, with `_meta` fields for timing, token savings, and cost avoided on each retrieval.

The missing product is a **visual, repeatable, persuasive demonstration harness** that makes these differences obvious to technical buyers, developers, and content audiences.

---

## 3. Product Vision

Build a chat-style workbench that lets a user ask real questions about a real repo and compare two retrieval strategies side-by-side:

* **Brute-force AI**
* **Precision AI with the full j*Munch stack**

This is not merely a benchmark runner. It is a **benchmark harness disguised as an AI coding assistant**, so the value is emotionally obvious and technically credible.

The product should make three truths visible:

1. **jCodeMunch retrieves implementation artifacts precisely**
2. **jDocMunch retrieves documentation artifacts precisely**
3. **jMRI is the shared retrieval language both systems speak**, using stable IDs, exact retrieval, and `_meta` telemetry.

---

## 4. Goals

### Primary goals

* Demonstrate measurable token and latency savings for the same prompt on the same repo
* Make jMRI visible as a retrieval workflow, not invisible plumbing
* Show the difference in context quality between naive file reading and precise retrieval
* Produce a compelling demo suitable for YouTube, sales, documentation, and live product walkthroughs

### Secondary goals

* Let users inspect retrieval traces and returned artifacts
* Support repeated runs across multiple repos and prompts
* Provide exportable benchmark results for sharing or publishing

### Non-goals for v1

* Full autonomous coding agent loop
* Multi-user cloud collaboration
* Repo editing and commit generation
* Broad MCP tool orchestration beyond baseline vs j Suite comparison
* Fairness-normalized academic benchmarking across many model vendors

---

## 5. Target Users

### Primary

* Developers evaluating jCodeMunch/jDocMunch
* Technical leads evaluating AI tooling ROI
* Buyers or prospects who need proof rather than claims
* YouTube viewers or readers watching a live comparison demo

### Secondary

* Internal engineering teams testing retrieval efficiency
* AI tooling builders interested in implementing or understanding jMRI
* Content creators producing technical demos

---

## 6. Core User Stories

### Repo setup

* As a user, I want to select a local repo folder so I can run comparisons against a real codebase.
* As a user, I want to point the app at a GitHub repo I cloned so I can use unfamiliar, public projects for demos.

### Chat workflow

* As a user, I want to ask a natural-language question like “How does this app authenticate?” and get an answer in baseline mode.
* As a user, I want to rerun that exact same question in j Suite mode and compare the result.

### Comparison

* As a user, I want to see input tokens, output tokens, total tokens, latency, and estimated cost for both runs.
* As a user, I want to see how many files, symbols, or sections were accessed in each run.
* As a user, I want a clear delta view showing savings and speedup.

### Transparency

* As a user, I want to inspect the retrieval trace so I can see what the system actually did.
* As a user, I want to inspect the context passed to the model in both runs so I can see the difference in quality and size.

### Demonstration of jMRI

* As a user, I want to see `discover()`, `search()`, and `retrieve()` calls in the trace so it is obvious that jMRI is the shared interface underlying the smarter run. jMRI requires these core operations and stable IDs returned by search for exact retrieval later.

---

## 7. Core Product Principles

### Fair comparison

The product must keep comparison runs fair:

* same repo
* same user prompt
* same model
* same temperature/settings
* same system prompt where possible
* only the retrieval architecture differs

### Radical transparency

The product should expose:

* what was searched
* what was retrieved
* what context was sent
* how many tokens were consumed
* how long it took

### Precision over theater

This should not feel like a fake benchmark. The trace, artifacts, and measurements must feel inspectable and real.

### Local-first

The product should work against local repositories and local indexes to keep setup simple and privacy strong.

---

## 8. Functional Requirements

## 8.1 Repo Selection and Indexing

The system shall allow the user to:

* select a local repo folder
* assign or display a repo identifier
* trigger indexing for code via jCodeMunch
* trigger indexing for docs via jDocMunch
* view indexing status and indexed source summaries

jMRI `discover()` is expected to enumerate available knowledge sources after indexing.

### Acceptance criteria

* User can browse to a folder and register it as the active repo
* User can see whether code/docs are indexed
* User can re-index on demand
* Indexed repo appears in source inventory

---

## 8.2 Chat Interface

The system shall present a chat-style interface that supports:

* user prompt input
* conversation history
* run mode badges
* rerun of the same prompt across modes
* pinned sample prompts for demos

### Acceptance criteria

* User can type a prompt and run Baseline mode
* User can rerun the same prompt in j Suite mode without retyping
* Transcript clearly labels each run

---

## 8.3 Run Modes

The system shall support at minimum:

### Baseline mode

No jMRI/jCodeMunch/jDocMunch retrieval. The orchestrator may use naive file inspection strategies, full-file reads, directory browsing, or chunk-style context loading.

### j Suite mode

Uses:

* jMRI retrieval flow
* jCodeMunch for code retrieval
* jDocMunch for documentation retrieval

The jMRI flow should be visible in the trace as:

* `discover()`
* `search(query)`
* `retrieve(id)`
* optionally `metadata(id?)`

jMRI specifies that search returns IDs and summaries only, not full content; full payload arrives only at retrieval time.

### Acceptance criteria

* User can switch between Baseline and j Suite
* Same prompt can be rerun in both modes
* j Suite trace explicitly shows jMRI-style operations

---

## 8.4 Metrics Collection

The system shall collect and display per-run metrics:

* prompt/input tokens
* completion/output tokens
* total tokens
* wall-clock latency
* number of tool calls
* number of files opened
* number of symbols retrieved
* number of doc sections retrieved
* estimated cost
* token savings where available
* time spent in retrieval where available

jMRI and the reference implementations include `_meta` telemetry such as `tokens_saved`, `total_tokens_saved`, `timing_ms`, and optional `cost_avoided`, `response_tokens`, `naive_tokens`, and `retrieval_version`.

### Acceptance criteria

* Each run displays a metrics card
* Comparison view shows absolute and percentage differences
* j Suite metrics incorporate `_meta` fields when returned

---

## 8.5 Trace Viewer

The system shall expose a per-run trace that includes:

* orchestration steps
* tool calls
* files opened
* search queries
* returned IDs
* retrieved symbols/sections
* `_meta` values where available

For j Suite runs, the trace must make jMRI visible by showing that retrieval is done via stable IDs, not by broad file loading. Stable IDs are a core part of the spec and are required to survive restarts and be cacheable.

### Acceptance criteria

* User can expand a trace panel after each run
* Trace differentiates baseline file reading from jMRI search/retrieve flow
* Retrieved artifacts can be previewed

---

## 8.6 Context Viewer

The system shall let users inspect the context payload sent to the model for each run.

This must support:

* raw or formatted context preview
* total size/tokens of sent context
* highlighting of retrieved artifacts in j Suite mode
* highlighting of file blobs/chunks in Baseline mode

### Acceptance criteria

* User can open “Context Sent”
* Baseline and j Suite contexts are inspectably different
* j Suite context is smaller and more targeted in typical runs

---

## 8.7 Comparison Summary

The system shall render a comparison summary for each paired run, including:

* baseline total tokens
* j Suite total tokens
* tokens saved
* percent reduction
* baseline latency
* j Suite latency
* speedup percentage
* cost avoided
* retrieval quality notes if applicable

### Acceptance criteria

* Comparison appears after both runs are completed
* Summary can be copied or exported
* Values are tied to the two specific run IDs

---

## 8.8 Export / Share

The system should support exporting:

* JSON benchmark data
* markdown summary
* screenshot-friendly comparison report

### Acceptance criteria

* User can export paired comparison results
* Export includes prompt, repo, model, settings, metrics, and trace summary

---

## 9. UX Requirements

## 9.1 Main Layout

Recommended layout:

### Left pane

* repo selector
* prompt input
* chat transcript

### Right pane

* run mode controls
* metrics cards
* comparison summary
* trace viewer
* context viewer

## 9.2 Controls

Minimum controls:

* repo path selector
* model selector
* Baseline / j Suite toggle
* run button
* rerun same prompt button

Advanced controls, hidden by default:

* enable jCodeMunch only
* enable jDocMunch only
* show jMRI trace
* temperature
* max steps
* context cap

## 9.3 Presentation

The app should visually emphasize:

* same prompt
* same repo
* different architecture
* measurable delta

This should feel like a dyno chart for context retrieval rather than a generic chatbot.

---

## 10. Technical Requirements

## 10.1 Supported Inputs

v1 shall support:

* local folders containing a git repo or ordinary project directory
* documentation files already present in the repo
* optionally a “clone from GitHub URL” helper later, but not required for v1

## 10.2 Backend Orchestrator

The backend shall:

* load repo context
* dispatch baseline workflow
* dispatch j Suite workflow
* normalize metrics from both paths
* persist run history locally

## 10.3 Retrieval Integrations

The system shall integrate with:

* jCodeMunch for code indexing and symbol retrieval
* jDocMunch for documentation indexing and section retrieval
* jMRI-style orchestration around discovery, search, retrieval, and metadata

The product should preserve the mapping between jMRI methods and tool-level implementations. The spec explicitly maps jCodeMunch and jDocMunch to jMRI operations. 

## 10.4 Measurement Integrity

The system shall record:

* start time
* end time
* model request metrics
* retrieval metrics
* orchestrator step counts

Where possible, j Suite mode should record `_meta.timing_ms`, `_meta.tokens_saved`, `_meta.total_tokens_saved`, and optional cost fields from the retrieval layer.

## 10.5 Persistence

The app shall locally persist:

* configured repos
* run history
* indexed state
* exported benchmark sessions

---

## 11. Suggested v1 Tech Stack

Recommended practical v1:

* **Backend:** FastAPI
* **Frontend:** React
* **Local storage:** SQLite or simple JSON session store
* **Model provider:** one provider initially
* **Retrieval backends:** jCodeMunch + jDocMunch
* **Packaging:** local web app first, desktop wrapper later

Reason: fast to ship, easy to demo, easy to instrument.

---

## 12. Success Metrics

### Product success

* User can run same prompt in both modes in under 2 minutes of setup
* 90% of demo sessions complete without manual recovery
* At least one compelling repository demo can be recorded end-to-end

### Demonstration success

* j Suite mode shows materially fewer total tokens than Baseline on representative repo questions
* j Suite mode shows visibly more precise context payloads
* jMRI trace is visible enough that viewers understand it as a shared retrieval interface

### Business success

* Increased conversion for j*Munch products after users see live comparison
* Reusable benchmark exports for docs, video, and social proof

---

## 13. Representative Demo Prompts

These are especially strong because they naturally exercise both code and documentation retrieval:

* “How does this app authenticate?”
* “Where is the login callback handled?”
* “What function validates tokens?”
* “What docs explain local setup?”
* “What config controls database connection?”
* “Where is OAuth implemented?”
* “How is session state stored?”

These align well with the jMRI examples and the common “find the auth flow” pain point described in your own material.

---

## 14. Risks and Mitigations

### Risk: baseline mode looks intentionally dumb

**Mitigation:** keep baseline fair and constrained, not sabotaged. Use honest naive strategies, not caricatures.

### Risk: repo quality affects results

Some repos have poor docs or odd structure. jDocMunch itself documents that poor structure and flat reference pages can reduce retrieval quality. 
**Mitigation:** curate a starter set of good demo repos.

### Risk: ambiguous prompts muddy the comparison

Underspecified prompts can produce imperfect candidate selection even when extraction is exact after the target is chosen.
**Mitigation:** provide preset prompts and recommended demo flows.

### Risk: jMRI remains too abstract

**Mitigation:** show the trace and stable IDs, not just the final answer.

### Risk: measurement confusion between model tokens and retrieval savings

**Mitigation:** separate:

* model input/output tokens
* retrieved context size
* `_meta.tokens_saved`
* estimated cost avoided

---

## 15. Phased Delivery

## Phase 1: Thin-slice proof

* local repo selection
* baseline run
* j Suite run
* metrics comparison
* trace viewer

## Phase 2: Better transparency

* context viewer
* export report
* preset prompts
* run history

## Phase 3: Advanced controls

* code-only mode
* docs-only mode
* custom retrieval settings
* multiple model providers

## Phase 4: Demo polish

* screenshot-ready report layouts
* benchmark session templates
* branded public demo mode

---

## 16. Open Questions

* Should Baseline mode be allowed to use grep/search tools, or must it be pure file reading?
* Should j Suite be a single toggle in v1, with advanced per-component toggles hidden?
* Should the first version support only local repos, or also cloning from a URL?
* Should we expose raw `_meta` JSON or only a humanized metrics summary?
* Should the comparison always be sequential, or can we allow a side-by-side dual run?

---

## 17. Recommended v1 Product Definition

**MunchBench is a local-first AI repo interrogation app that compares brute-force model context gathering against jMRI-powered precision retrieval across code and docs. It lets users ask the same question of the same repository in two modes and see the exact difference in tokens, latency, and retrieval behavior.**


