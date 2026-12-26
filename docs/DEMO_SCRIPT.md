# MVP Demo Script

> Target length: **2:30–3:00**. Demonstrate the user workflow, the resulting postmortem, and
> the execution details without leaving the single-workspace interface.

## Before recording

- [ ] Open the deployed build in a private window and confirm it loads.
- [ ] Decide whether to use offline mode or a configured remote provider.
- [ ] If using BYOK, verify connectivity beforehand and keep the API key out of the recording.
- [ ] Use synthetic incident details; do not expose customer or production secrets.
- [ ] Verify the final video is 2–4 minutes and Public or Unlisted.

## Beat 1 — The job to be done (0:00–0:25)

**On screen:** The Incident Postmortem Autopilot workspace.

**Say:** "Swarmforge turns an operational signal into a postmortem. Specialist agents retrieve
evidence, analyze incident data, challenge the findings, and check policy before producing a
cited report. Offline mode is ready to run; an OpenAI-compatible model is optional."

## Beat 2 — Provide the incident (0:25–0:50)

**Do:** Enter a synthetic incident, an audience, and a review window. Optionally open Model
settings and show the selected mode. Do not reveal the API key.

**Say:** "The operator provides the incident and intended audience. The run is explicit; nothing
starts or sends to a remote provider until I choose Generate postmortem."

## Beat 3 — Run the agent (0:50–1:35)

**Do:** Generate the postmortem. Keep the status visible, then expand Execution details.

**Say:** "The workflow schedules independent research and analysis work, validates each agent's
structured output, and only publishes after the policy check passes. The activity panel shows
the actual node states and recent events. If a remote response fails its contract, the trace
shows the offline fallback."

## Beat 4 — Review the deliverable (1:35–2:15)

**Do:** Scroll through the report and show its evidence, quantified impact, contributing factors,
action items, guardrail record, and replay recipe. Download the markdown.

**Say:** "This is the result: claims carry citations, numerical findings come from tool outputs,
and action items have owners. BYOK prose is labeled as model-generated; the report structure
and tool-derived metrics are assembled locally."

## Beat 5 — Close (2:15–2:50)

**Do:** Point out the run status and adapter/model in Execution details. Show the terminal output
from `npm test` if time permits.

**Say:** "The MVP focuses on one SRE job instead of a collection of showcase pages. The agent
still runs as a bounded workflow with retries, policy enforcement, deterministic offline replay,
and inspectable execution events. The repository includes the architecture, setup, and test
documentation."
