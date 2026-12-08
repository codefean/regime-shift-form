import { config } from "./config.js";
import { sections } from "./fields.mjs?v=3";
import { payloadFrom } from "./validation.mjs?v=3";
import { setupLocation } from "./location.mjs?v=2";

const form = document.querySelector("#case-form");
const button = document.querySelector("#submit");
const message = document.querySelector("#message");
const container = document.querySelector("#sections");

for (const [index, section] of sections.entries()) {
  const element = document.createElement(
    section.optional ? "details" : "section",
  );
  element.className = section.optional ? "section analysis-section" : "section";
  element.id = section.id;
  const heading = document.createElement(section.optional ? "summary" : "h2");
  heading.textContent = `${String(index + 1).padStart(2, "0")}  ${section.title}${section.optional ? " (optional)" : ""}`;
  element.append(heading);
  if (section.description) {
    const description = document.createElement("p");
    description.className = "section-description";
    description.textContent = section.description;
    element.append(description);
  }
  for (const field of section.fields) {
    const wrapper = document.createElement("div");
    wrapper.className = "field";
    const label = document.createElement(
      field.kind === "multi" ? "div" : "label",
    );
    label.id = `${field.name}-label`;
    label.className = "field-label";
    label.textContent = field.label;
    if (field.kind !== "multi") label.htmlFor = field.name;
    if (field.required) {
      const star = document.createElement("span");
      star.className = "required";
      star.textContent = " *";
      star.setAttribute("aria-hidden", "true");
      label.append(star);
    }
    wrapper.append(label);
    if (field.help) {
      const help = document.createElement("p");
      help.id = `${field.name}-help`;
      help.className = "help";
      help.textContent = field.help;
      wrapper.append(help);
    }
    if (field.kind === "links") {
      const list = document.createElement("div");
      let nextId = 1;
      function addLink() {
        const row = document.createElement("div");
        row.className = "link-row";
        const input = document.createElement("input");
        const number = nextId++;
        input.id = number === 1 ? field.name : `${field.name}-${number}`;
        input.name = field.name;
        input.type = "url";
        input.placeholder = "https://doi.org/...";
        input.maxLength = field.maxLength;
        input.setAttribute("aria-label", `Reference link ${number}`);
        input.setAttribute("aria-describedby", `${field.name}-help`);
        row.append(input);
        if (number > 1) {
          const remove = document.createElement("button");
          remove.type = "button";
          remove.className = "secondary";
          remove.textContent = "Remove";
          remove.setAttribute("aria-label", `Remove reference link ${number}`);
          remove.addEventListener("click", () => row.remove());
          row.append(remove);
        }
        list.append(row);
        return input;
      }
      const add = document.createElement("button");
      add.type = "button";
      add.className = "secondary add-link";
      add.textContent = "Add another link";
      add.addEventListener("click", () => addLink().focus());
      addLink();
      wrapper.append(list, add);
      form.addEventListener("reset", () => {
        for (const row of [...list.children].slice(1)) row.remove();
        nextId = 2;
      });
    } else if (field.kind === "multi") {
      const dropdown = document.createElement("details");
      dropdown.className = "multi";
      const summary = document.createElement("summary");
      summary.textContent = "Select options";
      summary.setAttribute(
        "aria-label",
        `${field.label}${field.required ? " (required)" : ""}`,
      );
      const count = document.createElement("span");
      count.className = "selection-count";
      count.textContent = "0 selected";
      summary.append(count);
      if (field.help)
        summary.setAttribute("aria-describedby", `${field.name}-help`);
      const options = document.createElement("div");
      options.className = "options";
      options.setAttribute("role", "group");
      options.setAttribute("aria-labelledby", label.id);
      const preview = document.createElement("p");
      preview.className = "selection-preview";
      function updateSelection() {
        const selected = [...options.querySelectorAll("input:checked")].map(
          (input) => input.value,
        );
        count.textContent = `${selected.length} selected`;
        preview.textContent = selected.join(" · ");
      }
      for (const choice of field.choices) {
        const option = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.name = field.name;
        input.value = choice;
        option.append(input, document.createTextNode(choice));
        options.append(option);
      }
      options.addEventListener("change", updateSelection);
      dropdown.append(summary, options);
      wrapper.append(dropdown, preview);
      form.addEventListener("reset", () => {
        dropdown.open = false;
        setTimeout(updateSelection, 0);
      });
    } else {
      const input = document.createElement(
        field.kind === "textarea"
          ? "textarea"
          : field.kind === "select"
            ? "select"
            : "input",
      );
      input.name = field.name;
      input.id = field.name;
      input.required = Boolean(field.required);
      if (field.maxLength) input.maxLength = field.maxLength;
      if (field.help)
        input.setAttribute("aria-describedby", `${field.name}-help`);
      if (field.kind === "select") {
        input.add(new Option("Leave blank / not reported", ""));
        for (const choice of field.choices)
          input.add(new Option(choice, choice));
      } else if (field.kind === "textarea") {
        input.rows = 4;
      } else {
        input.type = field.kind === "date" ? "date" : "text";
        if (field.kind === "coordinate") input.inputMode = "decimal";
      }
      if (field.name === "location") {
        input.autocomplete = "off";
        const row = document.createElement("div");
        row.className = "search-row";
        const search = document.createElement("button");
        search.id = "search";
        search.type = "button";
        search.textContent = "Search map";
        row.append(input, search);
        wrapper.append(row);
        const status = document.createElement("p");
        status.id = "map-status";
        status.setAttribute("role", "status");
        status.setAttribute("aria-live", "polite");
        const results = document.createElement("div");
        results.id = "search-results";
        const map = document.createElement("div");
        map.id = "map";
        map.setAttribute("role", "region");
        map.setAttribute(
          "aria-label",
          "Case study location map. Click to place a pin, or enter coordinates below.",
        );
        const clear = document.createElement("button");
        clear.id = "clear-location";
        clear.type = "button";
        clear.className = "secondary";
        clear.textContent = "Clear pin and coordinates";
        const credit = document.createElement("p");
        credit.className = "map-credit";
        credit.textContent =
          "Search text is sent to Photon. Map tiles are provided by OpenStreetMap. Coordinates are required; choose a representative point for a larger study area.";
        wrapper.append(status, results, map, clear, credit);
      } else {
        wrapper.append(input);
      }
    }
    element.append(wrapper);
  }
  container.append(element);
}

const apiBase = config.apiBase.trim().replace(/\/$/, "");
const ready =
  /^https:\/\/[^/\s]+$/.test(apiBase) ||
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(apiBase);
button.disabled = !ready;
if (!ready)
  document.querySelector("#setup").textContent =
    "Preview only — the research database is not connected yet.";
setupLocation(form);

// Spam controls the server checks: a proof-of-work puzzle (ALTCHA) solved in the browser,
// a hidden field that people never fill in, and the time the form was opened.
const altcha = document.querySelector("altcha-widget");
altcha.setAttribute("challengeurl", `${apiBase}/api/v1/altcha-challenge`);
let startedAt = Date.now();
// One key per case study, kept across retries, so a retry after a lost reply is not stored twice.
let submissionKey = crypto.randomUUID();
function startOver() {
  startedAt = Date.now();
  submissionKey = crypto.randomUUID();
}

async function problemFrom(response) {
  let body = {};
  try {
    body = await response.json();
  } catch {}
  if (response.status === 400 && Array.isArray(body.details))
    return `Please check these answers: ${body.details.join("; ")}.`;
  if (response.status === 403)
    return "The spam check expired or failed. Please tick the check box again and resubmit.";
  if (response.status === 413)
    return "This case study is too long to send in one go. Please shorten the longest text fields.";
  if (response.status === 429)
    return "Too many submissions from this network in the last hour. Your entries are still here; please try again later.";
  return `The database did not accept this case study (HTTP ${response.status}). Your entries are still here. Please try again later or contact the research team.`;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!ready || button.disabled) return;
  message.textContent = "";
  message.dataset.error = "false";
  try {
    const data = new FormData(form);
    const payload = payloadFrom(data);
    const proof = String(data.get("altcha") ?? "");
    if (!proof)
      throw Error(
        "Please tick the spam check box below and wait for it to finish, then submit again.",
      );
    button.disabled = true;
    message.textContent = "Submitting your case study…";
    const response = await fetch(`${apiBase}/api/v1/submissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        schema_version: 1,
        idempotency_key: submissionKey,
        form_started_at: startedAt,
        website: String(data.get("website") ?? ""),
        altcha: proof,
      }),
      signal: AbortSignal.timeout(20000),
    });
    altcha.reset?.(); // each puzzle answer can be used once
    if (!response.ok) throw Error(await problemFrom(response));
    form.reset();
    startOver();
    document.querySelector("#analysis").open = false;
    message.textContent =
      "Thank you. Your case study has been submitted for researcher review.";
  } catch (error) {
    message.dataset.error = "true";
    message.textContent = ["TypeError", "TimeoutError", "AbortError"].includes(
      error.name,
    )
      ? "We could not confirm delivery. Your entries are still here. It is safe to submit again: a repeat of the same submission is not stored twice."
      : error.message;
  } finally {
    button.disabled = false;
    message.focus();
  }
});
