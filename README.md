# Regime Shifts Database — a guide to the submission form

This guide explains the code behind the case-study submission form and how its database works. The form collects the location, characteristics, drivers, impacts, references, and optional narrative for a regime-shift case study. Submissions go to the Regime Shifts Database server at Stockholm University, where they wait for researcher review before anything is published.

Code: [github.com/codefean/regime-shift-form](https://github.com/codefean/regime-shift-form).

## Where to start

Start with `fields.mjs`: it defines every question, its help text, whether it is required, and its available choices. `app.js` turns those definitions into form controls and handles submission. The SQL files in `database/` define storage, validation, and access permissions.

The website uses HTML, CSS, and JavaScript without an application framework or build step. The Stockholm University server supplies the database and the submission API (R plumber). The `database/` folder holds the earlier Supabase setup, kept for reference only.

## What each file does

| File                             | Purpose                                                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.html`                     | The page shell, navigation, introduction, form container, and submission message. Most questions are added by JavaScript.                                  |
| `style.css`                      | Fonts, colours, spacing, and desktop/mobile layouts.                                                                                                       |
| `fields.mjs`                     | The 42 form-field definitions, grouped into seven sections.                                                                                                |
| `app.js`                         | Builds the form controls, manages multiple reference-link inputs, collects answers, and sends reports to the university server.                            |
| `validation.mjs`                 | Checks required answers, categories, coordinates, dates, year ranges, text lengths, and reference-link formats. Converts blank optional answers to `null`. |
| `location.mjs`                   | Place search, search results, the draggable map pin, and coordinate entry.                                                                                 |
| `map-config.mjs`                 | Place-search and map-tile endpoints and map attribution.                                                                                                   |
| `config.js`                      | The address of the university server (`apiBase`).                                                                                                          |
| `check.mjs`                      | Automated checks for the JavaScript validation. These do not send anything to the server.                                                                  |
| `database/setup.sql`             | Creates the submissions table, database constraints, permissions, and row-level security policy.                                                           |
| `database/check-permissions.sql` | Tests permitted submissions, blocked public access, protected metadata, and invalid inputs. Rolls back test records.                                       |
| `assets/`                        | Source Sans Pro font files and their complete font licence.                                                                                                |

The `.mjs` files are JavaScript modules that share functions and values through imports and exports.

## How a submission reaches the database

1. The visitor fills in the questions and chooses a map point or enters coordinates.
2. The browser checks the answers and prepares a data object containing the 42 form fields.
3. A small proof-of-work puzzle ([ALTCHA](https://altcha.org), in `assets/altcha/`) runs in the browser as a spam check. The browser sends the answers, the puzzle answer, a one-time submission key, and a hidden honeypot field to the server over HTTPS.
4. The server checks the spam controls, rate limits, and every answer against the allowed choices, then stores an accepted report in a review queue. A repeat of the same submission (same key) is not stored twice.
5. The server assigns an ID, submission time, `pending` review status, and schema version `1`. Reviewers approve, edit or reject it in the review app; approved cases are published under CC BY-NC 4.0 with the contributor names.
6. The form clears after a successful response. If submission fails, the answers stay in the form.

The six required fields are **Date, Case study name, Main contributor, Type of regime shift, Latitude, and Longitude**. The type can include several selections. The Date field is the template's entry date; it is not automatically interpreted as the date of the regime shift. `year_or_duration` records the shift's year or period separately.

Optional blank answers are stored as `NULL`, meaning no value was supplied. That is different from explicitly selecting an available `Unknown` option.

## How the database is organised

One table, `public.regime_shift_submissions`, stores the reports. Each row is a submission, not necessarily a verified or unique case. It contains 42 form fields and five database-managed fields.

| Group                     | Stored fields and meaning                                                                                                                                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Case study and location   | `entry_date`, `case_study_name`, `location`, `latitude`, `longitude`, `region`, `countries`, `continents_oceans`. The map label, region, and countries remain separate.                                               |
| Contributors              | `main_contributor`, `other_contributors`: contributor names.                                                                                                                                                          |
| Basic information         | `summary`, `regime_shift_types`, `regime_shift_type_other`, `ecosystem_types`, `land_uses`, `spatial_scale`.                                                                                                          |
| Drivers and impacts       | `direct_drivers`, `ecosystem_processes`, `provisioning_services`, `regulating_services`, `cultural_services`, `human_wellbeing`, `sdgs`.                                                                              |
| Key attributes            | `time_scales`, `reversibility`, `evidence`, `confidence_existence`, `confidence_mechanism`, `year_or_duration`.                                                                                                       |
| Thresholds and references | `threshold_variable`, `threshold_value`, `threshold_units`, `reference_text`, `reference_doi`. Threshold values remain text to preserve source notation and multiple values.                                          |
| Optional narrative        | `introduction`, `alternate_regimes`, `drivers_causes`, `shift_mechanism`, `impacts_narrative`, `management_options`, `diagrams_photos`, `observations_comments`.                                                      |
| Database-managed fields   | `id` uniquely identifies the submission; `submitted_at` records receipt time; `review_status` is `pending`, `approved`, or `rejected`; `reviewer_notes` holds research-team notes; `schema_version` is currently `1`. |

Multiple-choice answers are PostgreSQL arrays: one report can hold several selections. Single-choice answers are text. Coordinates are numeric decimal latitude/longitude, and the map point represents a location rather than a study-area boundary.

Reference links have separate input boxes, but are stored together as comma-separated text in `reference_doi`. Reference citations are stored separately in `reference_text`; they are not automatically linked to individual URLs. Countries are also stored as comma-separated text. Diagrams and photos are described through text or links; there are no file uploads.

## Permissions and researcher review

The browser holds no keys or passwords. The server's submission login can only add a report to the review queue; it cannot read, edit, or publish anything. The server refuses posts from other websites (CORS), oversized posts, more than a few posts an hour from one network, posts without a valid ALTCHA answer, and answers outside the allowed choices. Reports that look automated are flagged for reviewers rather than silently dropped.

Researchers review submissions in a separate review app on the university server, signed in with their Stockholm University account. They can approve, edit, or reject a report, and every action is logged. Only approved reports are published, with a version history.

## Running and checking it

From the repository folder, with Python 3 installed:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`. The local preview posts to the server in `config.js`, which only accepts posts from the published form's address, so local submissions are refused unless you point `apiBase` at a test server that allows `http://localhost:8000`.

Run the browser-validation checks with a recent Node.js version supporting `FormData`:

```sh
node check.mjs
```

The website can be hosted on GitHub Pages from `main`, `/ (root)`, with no build step. This is the documented hosting configuration, rather than a verification of current repository settings.

If category choices change, update both `fields.mjs` and the server's vocabulary table, which the server uses to check answers. The existing `Moonson` label is retained from the original field definitions.

## Maps and current limitations

Leaflet displays the map, Photon supplies place search, and OpenStreetMap supplies the tiles. Search text goes to Photon; device geolocation is not requested. Contributors can enter coordinates manually if these services are unavailable.

There is no automatic detection of a case that duplicates an existing one, and sources are not verified automatically; reviewers do both. Retrying after an uncertain network response is safe: the same submission is stored only once.

Reference URLs are checked by the browser and again by the server. Narrative word counts are guidance; storage limits are enforced as character limits. Comma-separated reference storage should not be treated as an unambiguous list format, because URLs themselves can contain commas.

Before broad public promotion, confirm that the map services suit the expected traffic.

## References and licences

- [Original case-study template](https://docs.google.com/forms/d/e/1FAIpQLSe-zLessmx5jMPWO6Q6jtNYzD6Dj4h3bBRbxkBB_sSGxoi50g/viewform)
- [Regime Shifts Database](https://regimeshifts.org/)
- [Photon](https://github.com/komoot/photon)
- [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/)
- [Source Sans Pro font licence](assets/Source-Sans-Pro-LICENSE.md)
- [ALTCHA widget 2.3.0, MIT licence](assets/altcha/LICENSE.txt)
- Published cases: [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)
